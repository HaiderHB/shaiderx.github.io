// Server helpers for the Finni demo routes (not a route: only *.api.js files are). One JSON-mode LLM
// call at a time per slot (three slots per instance: the provider caps concurrency per account),
// retried with backoff on 429 / 5xx, the provider's token counts kept for the cost figure, and the
// same letter read once (cached by its text).
import crypto from 'crypto';
import { requireEnv } from 'demos/api';
import { DEMO_LLM } from 'demos/models';
import { getJSON, setJSON } from 'demos/store';
import { VERSION } from 'pages/demo/finni/logic.mjs';

export const MODEL = DEMO_LLM.model();
export const CACHE_SECONDS = 7 * 24 * 3600;
const LLM_URL = () => process.env.FAL_LLM_URL || 'https://fal.run/openrouter/router/openai/v1';
const llmKey = () => process.env.FAL_KEY || requireEnv('FAL_API_KEY');

export const hash = (...parts) =>
  crypto.createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 32);
export const randomId = prefix => `${prefix}_${crypto.randomBytes(6).toString('base64url')}`;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const SLOTS = Number(process.env.DEMO_FINNI_LLM_SLOTS) || 3;
let active = 0;
const waiting = [];
async function withSlot(fn) {
  if (active >= SLOTS) await new Promise(resolve => waiting.push(resolve));
  active += 1;
  try {
    return await fn();
  } finally {
    active -= 1;
    waiting.shift()?.();
  }
}

async function withRetry(fn, attempts = 4) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = String(error?.message);
      if (/\b(400|401|403|422)\b/.test(message) && !/upstream|no output|try again/i.test(message)) break;
      const limited = /\b429\b/.test(message);
      await sleep((limited ? 2000 : 700) + attempt * 1000 + Math.random() * 500);
    }
  }
  throw lastError;
}

/** One JSON-mode LLM call. Returns { data, usage: { input, output }, ms }. */
export function callJson({ system, user, maxTokens = 1400 }) {
  return withRetry(() =>
    withSlot(async () => {
      const started = Date.now();
      const response = await fetch(`${LLM_URL()}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Key ${llmKey()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          max_tokens: maxTokens,
          temperature: 0,
          response_format: { type: 'json_object' },
        }),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`llm ${response.status}: ${body.slice(0, 200)}`);
      }
      const payload = await response.json();
      const text = payload.choices?.[0]?.message?.content || '';
      let data;
      try {
        data = JSON.parse(text);
      } catch {
        const match = text.match(/\{[\s\S]*\}/);
        if (!match) throw new Error('llm 502: reply was not JSON (try again)');
        data = JSON.parse(match[0]);
      }
      return {
        data,
        ms: Date.now() - started,
        usage: { input: payload.usage?.prompt_tokens || 0, output: payload.usage?.completion_tokens || 0 },
      };
    })
  );
}

/**
 * Streams an LLM reply and calls onLine(text, ms) for every complete line as it arrives (the page shows
 * each field the moment it is read). Retries on 429 / 5xx only before the first token.
 * Returns { lines, usage: { input, output }, ms, firstMs }.
 */
export function streamLines({ system, user, maxTokens = 900, onLine }) {
  return withRetry(() =>
    withSlot(async () => {
      const started = Date.now();
      const response = await fetch(`${LLM_URL()}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Key ${llmKey()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
          max_tokens: maxTokens,
          temperature: 0,
          stream: true,
          stream_options: { include_usage: true },
        }),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`llm ${response.status}: ${body.slice(0, 200)}`);
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sse = '';
      let text = '';
      let firstMs = null;
      let usage = { input: 0, output: 0 };
      const lines = [];
      // Emits every complete top-level {...} object as soon as its closing brace arrives, whether the
      // LLM put one per line as asked or pretty-printed it across several
      let depth = 0;
      let inString = false;
      let escaped = false;
      let objectStart = -1;
      let scanned = 0;
      const flush = () => {
        for (let i = scanned; i < text.length; i += 1) {
          const ch = text[i];
          if (inString) {
            if (escaped) escaped = false;
            else if (ch === '\\') escaped = true;
            else if (ch === '"') inString = false;
          } else if (ch === '"') inString = depth > 0;
          else if (ch === '{') {
            if (depth === 0) objectStart = i;
            depth += 1;
          } else if (ch === '}' && depth > 0) {
            depth -= 1;
            if (depth === 0 && objectStart >= 0) {
              const part = text.slice(objectStart, i + 1).replace(/\s*\n\s*/g, ' ');
              const ms = Date.now() - started;
              lines.push({ text: part, ms });
              onLine?.(part, ms);
              objectStart = -1;
            }
          }
        }
        scanned = text.length;
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        sse += decoder.decode(value, { stream: true });
        const events = sse.split('\n');
        sse = events.pop();
        for (const event of events) {
          if (!event.startsWith('data:')) continue;
          const payload = event.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;
          let data;
          try {
            data = JSON.parse(payload);
          } catch {
            continue;
          }
          if (data.usage) usage = { input: data.usage.prompt_tokens || 0, output: data.usage.completion_tokens || 0 };
          const delta = data.choices?.[0]?.delta?.content;
          if (delta) {
            if (firstMs == null) firstMs = Date.now() - started;
            text += delta;
            flush();
          }
        }
      }
      return { lines, usage, ms: Date.now() - started, firstMs };
    })
  );
}

export const cacheKey =(kind, ...parts) => `cache:finni:${kind}:${hash(VERSION, MODEL, ...parts)}`;

export async function readCache(key) {
  return getJSON(key).catch(() => null);
}

export async function writeCache(key, value) {
  await setJSON(key, value, CACHE_SECONDS).catch(() => {});
}

/** One JSON line per step for the logs. */
export function trace(event, fields) {
  console.log(JSON.stringify({ evt: `finni.${event}`, at: new Date().toISOString(), ...fields }));
}

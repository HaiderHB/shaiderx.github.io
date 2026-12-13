// Server helpers for the Vena close demo routes (not a route: only *.api.js files are). One
// function-calling LLM turn at a time per slot (three slots per instance: the provider caps concurrency
// per account), retried with backoff on 429 and upstream hiccups, the provider's token counts kept for
// the cost figure. Finished runs are stored and replayed for identical requests (labelled on the page).
import crypto from 'crypto';
import { requireEnv } from 'demos/api';
import { DEMO_LLM } from 'demos/models';
import { getJSON, setJSON } from 'demos/store';
import { VERSION } from 'pages/demo/vena-close/agent.mjs';

export const MODEL = DEMO_LLM.model();
export const CACHE_SECONDS = 7 * 24 * 3600;
const LLM_URL = () => process.env.FAL_LLM_URL || 'https://fal.run/openrouter/router/openai/v1';
const llmKey = () => process.env.FAL_KEY || requireEnv('FAL_API_KEY');

export const hash = (...parts) => crypto.createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 32);
export const normalize = text => String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
export const cacheKey = (kind, ...parts) => `cache:vena-close:${kind}:${hash(VERSION, MODEL, ...parts.map(normalize))}`;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const SLOTS = Number(process.env.DEMO_VENA_CLOSE_LLM_SLOTS) || 3;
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

async function withRetry(fn, attempts = 5) {
  let lastError;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = String(error?.message);
      // The router wraps upstream hiccups ("no output") in a 400: retry those, not real client errors
      if (/\b(401|403|422)\b/.test(message) || (/\b400\b/.test(message) && !/upstream|no output|try again/i.test(message))) break;
      const limited = /\b429\b/.test(message);
      await sleep((limited ? 2000 : 700) + attempt * 1000 + Math.random() * 500);
    }
  }
  throw lastError;
}

/** One LLM turn with tools. Returns { content, toolCalls: [{ id, name, args }], usage: { input, output } }. */
export function callModel({ system, messages, tools, toolChoice = 'auto', maxTokens = 600 }) {
  return withRetry(() =>
    withSlot(async () => {
      const response = await fetch(`${LLM_URL()}/chat/completions`, {
        method: 'POST',
        headers: { Authorization: `Key ${llmKey()}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: MODEL,
          messages: [{ role: 'system', content: system }, ...messages],
          tools,
          tool_choice: toolChoice,
          max_tokens: maxTokens,
          temperature: 0,
        }),
      });
      if (!response.ok) {
        const body = await response.text().catch(() => '');
        throw new Error(`llm ${response.status}: ${body.slice(0, 200)}`);
      }
      const data = await response.json();
      const message = data.choices?.[0]?.message || {};
      const toolCalls = (message.tool_calls || []).map((call, index) => {
        let args = {};
        try {
          args = JSON.parse(call.function?.arguments || '{}');
        } catch {
          args = {};
        }
        return { id: call.id || `call_${index}`, name: call.function?.name, args };
      });
      return {
        content: message.content || '',
        toolCalls,
        usage: { input: data.usage?.prompt_tokens || 0, output: data.usage?.completion_tokens || 0 },
      };
    })
  );
}

export async function readCache(key) {
  return getJSON(key).catch(() => null);
}

export async function writeCache(key, value) {
  await setJSON(key, value, CACHE_SECONDS).catch(() => {});
}

/** Starts an NDJSON response; send(event) writes one line. */
export function ndjson(res) {
  res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
  return event => res.write(`${JSON.stringify(event)}\n`);
}

/** One JSON line per run for the logs (the observability a real deployment would ship to a tracer). */
export function trace(event, fields) {
  console.log(JSON.stringify({ evt: `vena-close.${event}`, at: new Date().toISOString(), model: MODEL, ...fields }));
}

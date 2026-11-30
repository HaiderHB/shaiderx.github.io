// Server helpers for the Float demo routes (not a route: only *.api.js files are). One
// function-calling turn at a time through the OpenAI-compatible router the other demos use, with the
// provider's token counts kept for the cost figure. LLM calls are gated to three at once on this
// instance and retried with backoff on rate limits (the provider caps concurrency per account).
import crypto from 'crypto';
import { requireEnv } from 'demos/api';
import { DEMO_LLM } from 'demos/models';
import { getJSON, listJSON, pushJSON, setJSON, setJSONIfAbsent } from 'demos/store';
import { VERSION } from 'pages/demo/float/agent';

export const MODEL = DEMO_LLM.model();
export const CACHE_SECONDS = 3 * 24 * 3600;
const LLM_URL = () => process.env.FAL_LLM_URL || 'https://fal.run/openrouter/router/openai/v1';
const llmKey = () => process.env.FAL_KEY || requireEnv('FAL_API_KEY');

export const hash = (...parts) => crypto.createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 32);
export const store = { get: getJSON, set: setJSON, setIfAbsent: setJSONIfAbsent, push: pushJSON, list: listJSON };
export const normalizeQuestion = text => String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
export const runKey = (question, context) => `cache:float:run:${hash(VERSION, MODEL, normalizeQuestion(question), normalizeQuestion(context))}`;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const SLOTS = Number(process.env.DEMO_FLOAT_LLM_SLOTS) || 3;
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
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = String(error?.message);
      // The router wraps upstream hiccups ("the model produced no output") in a 400: retry those
      if (/\b(401|403|422)\b/.test(message) || (/\b400\b/.test(message) && !/upstream|no output|try again/i.test(message))) break;
      const limited = /\b429\b/.test(message);
      await sleep((limited ? 2000 : 700) + attempt * 1000 + Math.random() * 500);
    }
  }
  throw lastError;
}

/** One agent turn: tools on offer, the model picks (or a forced tool on the last turn). */
export function callModel({ system, messages, tools, toolChoice = 'auto' }) {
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
          max_tokens: 700,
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

export async function getCachedRun(question, context) {
  return getJSON(runKey(question, context)).catch(() => null);
}

export async function saveRun(question, context, value) {
  await setJSON(runKey(question, context), value, CACHE_SECONDS).catch(() => {});
}

export function trace(event, fields) {
  console.log(JSON.stringify({ evt: `float.${event}`, at: new Date().toISOString(), ...fields }));
}

// Server helpers shared by the Owner demo routes (not a route: only *.api.js files are).
// The vision read (cached per image), retries on 429 with backoff, and one JSON log line per step.
import crypto from 'crypto';
import { DEMO_VISION, geminiVision } from 'demos/models';
import { getJSON, setJSON } from 'demos/store';
import { EXTRACT_PROMPT, MENU_SCHEMA } from 'pages/demo/owner/logic.mjs';

export const VERSION = 'owner-v2';
export const VISION_MODEL = DEMO_VISION.model();
export const CACHE_SECONDS = 7 * 24 * 3600;
const MAX_IMAGE_BYTES = 2_000_000;

export const hash = (...parts) =>
  crypto.createHash('sha256').update(parts.join('\u0000')).digest('hex').slice(0, 32);

export const randomId = prefix => `${prefix}_${crypto.randomBytes(6).toString('base64url')}`;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

/** Retries a provider call on 429 / 5xx with backoff (the provider key is shared with other demos). */
export async function withRetry(fn, { tries = 3, base = 900 } = {}) {
  let lastError;
  for (let attempt = 0; attempt < tries; attempt += 1) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      const message = String(error?.message || error);
      if (!/\b(429|500|502|503|504)\b/.test(message) || attempt === tries - 1) throw error;
      await sleep(base * 2 ** attempt + Math.random() * 300);
    }
  }
  throw lastError;
}

/** A data URL from the page (a sample menu or an upload) → { mimeType, data, bytes, sha }. */
export function readImage(value) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(value || ''));
  if (!match) return null;
  const bytes = Math.floor((match[2].length * 3) / 4);
  if (bytes < 2000 || bytes > MAX_IMAGE_BYTES) return null;
  return { mimeType: match[1], data: match[2], bytes, sha: hash(match[2]) };
}

const extractionKey = image => `cache:owner:extract:${hash(VERSION, VISION_MODEL, image.sha)}`;

export async function cachedExtraction(image) {
  try {
    return await getJSON(extractionKey(image));
  } catch {
    return null;
  }
}

/** The vision model reads the menu photo into JSON shaped by MENU_SCHEMA; one image is read once. */
export async function readMenu(image, { fresh = false } = {}) {
  if (!fresh) {
    const hit = await cachedExtraction(image);
    if (hit) return { ...hit, cached: true };
  }
  const started = Date.now();
  const { data, usage } = await withRetry(() =>
    geminiVision({
      model: VISION_MODEL,
      prompt: EXTRACT_PROMPT,
      image,
      schema: MENU_SCHEMA,
      maxTokens: 8000,
      temperature: 0,
    })
  );
  const value = { raw: data, ms: Date.now() - started, usage };
  await setJSON(extractionKey(image), value, CACHE_SECONDS).catch(() => {});
  return { ...value, cached: false };
}

/** One JSON line per step for the logs. */
export function trace(event, fields) {
  console.log(JSON.stringify({ evt: `owner.${event}`, at: new Date().toISOString(), ...fields }));
}

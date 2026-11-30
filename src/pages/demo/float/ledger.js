// Applying an approved action, exactly once (pure JS with a store interface: the API route passes the
// shared store, the page passes an in-browser one in preview mode). The server rebuilds the action
// from its typed payload (checkAction), derives the idempotency key from the action type plus a hash
// of the exact payload, and claims that key with SET NX before anything changes. A retry of the same
// approval finds the claim and gets the first result back, marked as replayed; nothing applies twice.
// Every approval, rejection, change and replay is appended to the audit log.
import { cardLabel, monthLabel } from './data';
import { canonical, checkAction } from './tools';

export const SESSION_PATTERN = /^s_[a-z0-9]{8,24}$/;
const TTL = 7 * 24 * 3600;

/** Small, stable string hash (cyrb53) so the browser and the server derive the same key. */
export function hash53(text) {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const ch = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export const idempotencyKey = action => `${action.type}:${hash53(canonical(action.payload))}`;

/** The action the server will apply, rebuilt from its type and payload only (the preview text is not trusted). */
export function rebuild(type, payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (type === 'set_card_limit') return checkAction({ type, card_id: payload.card_id, monthly_limit: Number(payload.monthly_limit) / 100 }).action;
  if (type === 'request_receipts') return checkAction({ type, month: payload.month, team: payload.team }).action;
  return null;
}

const toolCall = action => ({
  name: action.type,
  args: action.type === 'set_card_limit' ? { card_id: action.payload.card_id, monthly_limit: action.payload.monthly_limit / 100 } : { month: action.payload.month, team: action.payload.team || undefined, transactions: action.payload.transaction_ids.length },
});

function changeText(action) {
  if (action.type === 'set_card_limit') return `Limit on ${cardLabel(action.payload.card_id)} set to $${(action.payload.monthly_limit / 100).toLocaleString('en-CA')}/month (simulated)`;
  const people = action.preview.people.length;
  return `${people} receipt reminders sent for ${action.payload.transaction_ids.length} ${monthLabel(action.payload.month)} charges (simulated)`;
}

/**
 * op: 'approve' | 'reject'. Returns { status: 'applied' | 'replayed' | 'rejected', key, change, at, audit }.
 * store: { setIfAbsent(key, value, ttl), get(key), push(key, value, ttl), list(key) }.
 */
export async function decide(store, { session, op, type, payload, by = 'Sam Whitfield (finance lead)', attempt = 1, now = Date.now() }) {
  const action = rebuild(type, payload);
  if (!action) return { status: 'invalid', error: 'This action does not check out against the ledger.' };
  const key = idempotencyKey(action);
  const auditKey = `float:audit:${session}`;
  const call = toolCall(action);

  if (op === 'reject') {
    const entry = { id: `${key}:r:${now}`, at: now, actor: by, tone: 'muted', kind: 'rejected', text: `Rejected: ${action.title}`, key, call };
    await store.push(auditKey, entry, TTL);
    return { status: 'rejected', key, audit: await store.list(auditKey) };
  }

  const record = { key, at: now, change: changeText(action), title: action.title, approvedBy: by, call };
  const claimed = await store.setIfAbsent(`float:applied:${session}:${key}`, record, TTL);
  if (!claimed) {
    const first = (await store.get(`float:applied:${session}:${key}`)) || record;
    await store.push(auditKey, { id: `${key}:replay:${now}`, at: now, actor: 'Code', tone: 'warn', kind: 'replayed', text: `Retry ${attempt > 1 ? `#${attempt} ` : ''}matched the same key: returned the first result, nothing changed`, key, call }, TTL);
    return { status: 'replayed', key, change: first.change, at: first.at, audit: await store.list(auditKey) };
  }
  await store.push(auditKey, { id: `${key}:ok:${now}`, at: now, actor: by, tone: 'accent', kind: 'approved', text: `Approved: ${action.title}`, key, call }, TTL);
  await store.push(auditKey, { id: `${key}:applied:${now}`, at: now + 1, actor: 'Agent', tone: 'ok', kind: 'applied', text: record.change, key, call }, TTL);
  return { status: 'applied', key, change: record.change, at: now, audit: await store.list(auditKey) };
}

/** In-memory store with the same interface (preview mode in the browser, tests). */
export function memoryStore() {
  const map = new Map();
  return {
    async setIfAbsent(key, value) {
      if (map.has(key)) return false;
      map.set(key, value);
      return true;
    },
    async get(key) {
      return map.get(key) ?? null;
    },
    async push(key, value) {
      map.set(key, [...(map.get(key) || []), value].slice(-60));
    },
    async list(key) {
      return map.get(key) || [];
    },
  };
}

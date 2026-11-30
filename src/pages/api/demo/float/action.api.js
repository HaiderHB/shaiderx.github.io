// POST /api/demo/float/action/  { op: 'approve' | 'reject' | 'audit', session, type?, payload?, attempt? }
// Applies an approved action once: the server rebuilds it from its typed payload, derives the
// idempotency key from a hash of that payload, claims the key with SET NX, then writes the change and
// the approval to the session's audit log. A retry returns the first result (replayed), never a second
// change. No model calls, so it is free, but it still needs the private link.
import { COST, clampText, demoApi } from 'demos/api';
import { SESSION_PATTERN, decide } from 'pages/demo/float/ledger';
import { store, trace } from './server';

export const config = { api: { bodyParser: { sizeLimit: '8kb' } } };

export default demoApi(
  async (req, res) => {
    const op = ['approve', 'reject', 'audit'].includes(req.body?.op) ? req.body.op : null;
    const session = clampText(req.body?.session, 40);
    if (!op || !SESSION_PATTERN.test(session)) return res.status(400).json({ error: 'Send an op and the session id.', code: 'input' });
    if (op === 'audit') return res.status(200).json({ audit: await store.list(`float:audit:${session}`) });

    const type = ['set_card_limit', 'request_receipts'].includes(req.body?.type) ? req.body.type : null;
    if (!type) return res.status(400).json({ error: 'Unknown action type.', code: 'input' });
    const attempt = Math.max(1, Math.min(9, Number(req.body?.attempt) || 1));
    const result = await decide(store, { session, op, type, payload: req.body?.payload, attempt });
    if (result.status === 'invalid') return res.status(422).json({ error: result.error, code: 'invalid_action' });
    trace('action', { op, type, key: result.key, status: result.status, attempt });
    res.setHeader('Idempotent-Replayed', result.status === 'replayed' ? 'true' : 'false');
    res.status(200).json(result);
  },
  { cost: COST.free, requireKey: true }
);

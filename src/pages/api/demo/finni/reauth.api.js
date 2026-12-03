// POST /api/demo/finni/reauth/ { authId } -> { facts, paragraphs, checks, ok, rounds, ms, usage, costUsd, cached }
// For an expiring authorization on the sample board: code computes the request (period, units per CPT
// from utilization), the LLM writes the three-paragraph summary from the fact list, code checks it
// (numbers only from the facts, clinician placeholders, ids, length). A failed check sends the draft back
// once with the failures. Nothing is sent anywhere: the page shows it for a person to review.
import { COST, clampText, demoApi } from 'demos/api';
import { costUsd } from 'pages/demo/finni/logic.mjs';
import { REAUTH_SYSTEM, checkDraft, readParagraphs, reauthFacts } from 'pages/demo/finni/reauth.mjs';
import { SEEDED } from 'pages/demo/finni/tracker.mjs';
import { cacheKey, callJson, randomId, readCache, trace, writeCache } from './server';

export const config = { api: { bodyParser: { sizeLimit: '4kb' } } };

const authFor = req => {
  const id = clampText(req.body?.authId, 24).replace(/[^a-z]/g, '');
  return SEEDED.find(auth => auth.id === id) || null;
};

async function draft(facts, record) {
  const user = `Facts:\n${facts.facts.map((fact, i) => `${i + 1}. ${fact}`).join('\n')}`;
  let usage = { input: 0, output: 0 };
  let ms = 0;
  let messages = user;
  for (let round = 1; round <= 2; round += 1) {
    const reply = await callJson({ system: REAUTH_SYSTEM, user: messages, maxTokens: 600 });
    usage = { input: usage.input + reply.usage.input, output: usage.output + reply.usage.output };
    ms += reply.ms;
    const paragraphs = readParagraphs(reply.data);
    const result = checkDraft(paragraphs, facts, record);
    if (result.ok || round === 2) return { paragraphs, ...result, rounds: round, usage, ms };
    const failures = result.checks.filter(check => check.status === 'fail').map(check => `${check.label}: ${check.detail}`);
    messages = `${user}\n\nYour previous draft failed these checks, fix them:\n- ${failures.join('\n- ')}\n\nPrevious draft:\n${paragraphs.join('\n\n')}`;
  }
  return null;
}

export default demoApi(
  async (req, res) => {
    const auth = authFor(req);
    if (!auth) return res.status(400).json({ error: 'Pick an expiring authorization from the board.', code: 'input' });
    const facts = reauthFacts(auth, auth.id);
    if (facts.daysLeft > 45) return res.status(400).json({ error: 'That authorization is not close to expiring.', code: 'input' });
    const runId = randomId('reauth');
    const key = cacheKey('reauth', facts.facts.join('\n'));
    try {
      const hit = await readCache(key);
      const result = hit || (await draft(facts, auth.record));
      if (!hit) await writeCache(key, result);
      trace('reauth', { runId, authId: auth.id, ok: result.ok, rounds: result.rounds, cached: Boolean(hit), ms: result.ms });
      return res.status(200).json({
        runId,
        authId: auth.id,
        facts,
        ...result,
        costUsd: costUsd(result.usage),
        cached: Boolean(hit),
      });
    } catch (error) {
      console.error('[finni reauth]', runId, error);
      return res.status(502).json({ error: 'The drafting step is busy right now. Try again in a moment.', code: 'upstream' });
    }
  },
  {
    cost: async req => {
      const auth = authFor(req);
      if (!auth) return COST.free;
      return (await readCache(cacheKey('reauth', reauthFacts(auth, auth.id).facts.join('\n')))) ? COST.free : COST.llm;
    },
    requireKey: true,
  }
);

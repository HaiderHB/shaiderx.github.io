// POST /api/demo/vena-close/close/ { period?, pair?, fresh?, redteam? } -> NDJSON, one event a line:
//   { t: 'start', cached } { t: 'step', step } { t: 'stepDone', id, ms, status, summary, data }
//   { t: 'draft', draft } { t: 'done', ms, usage, costUsd, llmCalls, toolCalls }
// The month-end close: code calls the read tools over the sample cube in a fixed order, the LLM drafts
// one commentary line per material variance and calls propose_commentary, and the write gate in code
// turns each proposal into a pending diff, a held draft or a blocked call. Nothing is written here:
// approvals happen on the page. An identical close replays the stored events (labelled on the page).
import { COST, clampText, demoApi } from 'demos/api';
import { runClose } from 'pages/demo/vena-close/agent.mjs';
import { MONTHS, PAIRS } from 'pages/demo/vena-close/data.mjs';
import { cacheKey, callModel, ndjson, readCache, trace, writeCache } from './server';

export const config = { api: { bodyParser: { sizeLimit: '2kb' } } };

function readInput(body) {
  const period = clampText(body?.period, 10) || '2026-03';
  const pair = clampText(body?.pair, 24) || 'actual_vs_budget';
  return {
    period: MONTHS.some(m => m.id === period) ? period : null,
    pair: PAIRS[pair] ? pair : null,
    fresh: body?.fresh === true,
    redteam: body?.redteam === true,
  };
}

const keyFor = input => cacheKey('close', input.period, input.pair, input.redteam ? 'redteam' : 'normal');

export default demoApi(
  async (req, res) => {
    const input = readInput(req.body);
    if (!input.period || !input.pair) return res.status(400).json({ error: 'Pick a month from Jan to Mar 2026 and a scenario pair.', code: 'input' });
    const send = ndjson(res);
    const key = keyFor(input);

    const hit = input.fresh ? null : await readCache(key);
    if (hit?.events) {
      send({ t: 'start', cached: true, recorded: hit.recorded });
      for (const event of hit.events) send(event);
      return res.end();
    }

    const started = Date.now();
    const events = [];
    const emit = event => {
      const stamped = { ...event, at: Date.now() - started };
      events.push(stamped);
      send(stamped);
    };
    send({ t: 'start', cached: false });
    try {
      const run = await runClose({ ...input, callModel, emit });
      if (!run.error && run.drafts.every(d => d.status !== 'error')) await writeCache(key, { events, recorded: new Date().toISOString() });
      trace('close', {
        period: input.period,
        pair: input.pair,
        redteam: input.redteam,
        ms: run.ms,
        usage: run.usage,
        costUsd: run.costUsd,
        toolCalls: run.toolCalls,
        drafts: run.drafts?.map(d => ({ cell: d.cell_ref, status: d.status, check: d.check })),
      });
    } catch (error) {
      console.error('[vena-close] close failed', error);
      send({ t: 'error', message: 'The live run failed. Try again in a moment.' });
    }
    res.end();
  },
  {
    cost: async req => {
      const input = readInput(req.body);
      if (!input.period || !input.pair) return COST.free;
      return !input.fresh && (await readCache(keyFor(input))) ? COST.free : COST.llm * 2;
    },
    requireKey: true,
  }
);

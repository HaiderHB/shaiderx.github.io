// POST /api/demo/vena-close/ask/ { question, fresh? } -> NDJSON, one event a line:
//   { t: 'start', cached } { t: 'step', step } { t: 'stepDone', ... } { t: 'answer', answer } { t: 'done', ... }
// The question box: a read-only tool loop. The LLM picks tools (several per turn) and answers with
// sources; code then checks every figure in the answer against the tool results and blocks the ones
// that do not match. An identical question replays the stored events (labelled on the page).
import { COST, clampText, demoApi } from 'demos/api';
import { runAsk } from 'pages/demo/vena-close/agent.mjs';
import { cacheKey, callModel, ndjson, readCache, trace, writeCache } from './server';

export const config = { api: { bodyParser: { sizeLimit: '4kb' } } };

const readInput = body => ({ question: clampText(body?.question, 300).trim(), fresh: body?.fresh === true });

export default demoApi(
  async (req, res) => {
    const { question, fresh } = readInput(req.body);
    if (question.length < 4) return res.status(400).json({ error: 'Ask a question first.', code: 'input' });
    const send = ndjson(res);
    const key = cacheKey('ask', question);

    const hit = fresh ? null : await readCache(key);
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
      const run = await runAsk({ question, callModel, emit });
      if (!run.error) await writeCache(key, { events, recorded: new Date().toISOString() });
      trace('ask', { question, ms: run.ms, usage: run.usage, costUsd: run.costUsd, toolCalls: run.toolCalls, blocked: run.answer?.blocked, idk: run.answer?.idk });
    } catch (error) {
      console.error('[vena-close] ask failed', error);
      send({ t: 'error', message: 'The live run failed. Try again in a moment.' });
    }
    res.end();
  },
  {
    cost: async req => {
      const { question, fresh } = readInput(req.body);
      if (question.length < 4) return COST.free;
      return !fresh && (await readCache(cacheKey('ask', question))) ? COST.free : COST.llm * 2;
    },
    requireKey: true,
  }
);

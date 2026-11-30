// POST /api/demo/float/ask/  { question, context? } -> NDJSON, one event a line, as the agent works:
//   { t: 'start' } { t: 'plan', steps } { t: 'llm', turn, ms } { t: 'call', step, name, args }
//   { t: 'result', step, summary, facts, factList, data, ms } { t: 'answer', answer } { t: 'done', ms, usage }
// The LLM plans and picks typed tools; code runs every tool over the sample ledger, so every figure in
// the answer is computed in code and cited by id. An identical question replays the stored events
// (free, labelled as replayed on the page).
import { COST, clampText, demoApi } from 'demos/api';
import { runAgent } from 'pages/demo/float/agent';
import { callModel, getCachedRun, saveRun, trace } from './server';

export const config = { api: { bodyParser: { sizeLimit: '4kb' } } };

const readInput = body => ({ question: clampText(body?.question, 300).trim(), context: clampText(body?.context, 300).trim() });

export default demoApi(
  async (req, res) => {
    const { question, context } = readInput(req.body);
    if (question.length < 4) return res.status(400).json({ error: 'Ask a question first.', code: 'input' });

    res.writeHead(200, { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    const send = event => res.write(`${JSON.stringify(event)}\n`);

    const hit = await getCachedRun(question, context);
    if (hit?.events) {
      send({ t: 'start', cached: true });
      for (const event of hit.events) send(event);
      send({ ...hit.done, cached: true });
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
      const run = await runAgent({ question, context, callModel, emit });
      const done = { t: 'done', ms: run.ms, usage: run.usage, turns: run.usage.calls };
      send(done);
      if (run.answer) await saveRun(question, context, { events, done });
      trace('ask', { question, ms: run.ms, steps: run.steps.length, usage: run.usage, clarify: Boolean(run.answer?.clarify), typed: run.answer?.typedNumbers?.length || 0 });
    } catch (error) {
      console.error('[float] ask failed', error);
      send({ t: 'error', message: 'The live run failed. Try again in a moment.' });
    }
    res.end();
  },
  {
    cost: async req => {
      const { question, context } = readInput(req.body);
      return (await getCachedRun(question, context)) ? COST.free : COST.llm * 3;
    },
    requireKey: true,
  }
);

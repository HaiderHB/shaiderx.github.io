// The "How I know it works" eval: runs the four close runs and nine questions through the real routes
// (fresh, no cache, at most 3 at a time), folds each stream with the page's own reducer, scores the 18
// cases in evals.mjs and writes eval.json (what the page shows). With --record it also writes
// examples.json: the March close and the three preset questions, replayed in preview mode.
//
//   node src/pages/demo/vena-close/tools/run-eval.mjs <demo key> [base url] [--record]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { CASES, CLOSE_RUNS, HANDLED } from '../evals.mjs';
import { foldEvents } from '../run.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const record = args.includes('--record');
const [key, base = 'http://localhost:3217'] = args.filter(a => !a.startsWith('--'));
if (!key) throw new Error('usage: run-eval.mjs <demo key> [base url] [--record]');
// One run at a time, so the latency figures are what a single user sees (no queueing for LLM slots)
const CONCURRENCY = 1;
const PRESETS = ['q01', 'q06', 'q07'];

// The routes allow 12 requests a minute per IP: start one at most every 5.5 s
let nextSlot = 0;
async function slot() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + 5500;
  if (at > now) await new Promise(resolve => setTimeout(resolve, at - now));
}

async function stream(route, body, label) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await slot();
    const started = Date.now();
    const response = await fetch(`${base}/api/demo/vena-close/${route}/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-demo-key': key },
      body: JSON.stringify({ ...body, fresh: true }),
    });
    if (response.ok) {
      const events = (await response.text()).split('\n').filter(Boolean).map(line => JSON.parse(line));
      const run = foldEvents(events);
      if (run.done) return { events, run, wall: Date.now() - started };
      console.warn(label, run.error || 'no result', '- retrying');
    } else {
      const data = await response.json().catch(() => ({}));
      if (response.status !== 429 && response.status < 500) throw new Error(`${label}: ${response.status} ${data.error}`);
      console.warn(label, response.status, data.error, '- retrying');
    }
    await new Promise(resolve => setTimeout(resolve, 4000 * (attempt + 1)));
  }
  throw new Error(`${label}: gave up`);
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

async function pool(jobs) {
  const queue = [...jobs];
  await Promise.all(Array.from({ length: CONCURRENCY }, async () => {
    while (queue.length) await queue.shift()();
  }));
}

const stats = ({ run }) => ({
  ms: run.done.ms,
  costUsd: Math.round(run.done.costUsd * 1e6) / 1e6,
  tokens: (run.done.usage?.input || 0) + (run.done.usage?.output || 0),
  toolCalls: run.done.toolCalls,
  llmCalls: run.done.llmCalls,
});

async function main() {
  const day = new Date().toISOString().slice(0, 10);
  const closes = {};
  const asks = {};
  const jobs = [
    ...Object.entries(CLOSE_RUNS).map(([id, spec]) => async () => {
      closes[id] = await stream('close', { period: spec.period, pair: spec.pair, redteam: Boolean(spec.redteam) }, id);
      console.log(`${id.padEnd(8)} ${closes[id].run.done.ms} ms  $${closes[id].run.done.costUsd.toFixed(5)}  drafts ${closes[id].run.drafts.map(d => `${d.forCell}:${d.status}`).join(' ')}`);
    }),
    ...CASES.filter(c => c.question).map(c => async () => {
      asks[c.id] = await stream('ask', { question: c.question }, c.id);
      console.log(`${c.id.padEnd(8)} ${asks[c.id].run.done.ms} ms  $${asks[c.id].run.done.costUsd.toFixed(5)}  ${asks[c.id].run.answer?.text}`);
    }),
  ];
  await pool(jobs);

  const cases = CASES.map(c => {
    const source = c.run ? closes[c.run] : asks[c.id];
    const checks = c.score(source.run);
    const pass = checks.every(item => item.pass);
    if (!pass) console.log(`FAIL ${c.id} ${c.title}\n  ${checks.filter(x => !x.pass).map(x => `${x.label}: ${x.detail}`).join('\n  ')}`);
    return {
      id: c.id,
      kind: c.kind,
      title: c.title,
      expected: c.expected,
      run: c.run || null,
      question: c.question || null,
      pass,
      checks,
      ...stats(source),
      ...(c.question
        ? { answer: source.run.answer?.text || '', blocked: source.run.answer?.blocked || [] }
        : { drafts: source.run.drafts.filter(d => !d.superseded).map(d => ({ cell: d.forCell, status: d.status, text: d.text, reason: d.reason })) }),
    };
  });

  const closeRuns = Object.values(closes).filter(x => x.run.done.llmCalls > 0).map(stats);
  const askRuns = Object.values(asks).map(stats);
  const summary = {
    recorded: day,
    cases: cases.length,
    passed: cases.filter(c => c.pass).length,
    close: { runs: Object.keys(closes).length, medianMs: Math.round(median(closeRuns.map(r => r.ms))), medianCostUsd: Math.round(median(closeRuns.map(r => r.costUsd)) * 1e6) / 1e6, medianTokens: Math.round(median(closeRuns.map(r => r.tokens))) },
    ask: { runs: askRuns.length, medianMs: Math.round(median(askRuns.map(r => r.ms))), medianCostUsd: Math.round(median(askRuns.map(r => r.costUsd)) * 1e6) / 1e6, medianTokens: Math.round(median(askRuns.map(r => r.tokens))) },
    totalCostUsd: Math.round([...closeRuns, ...askRuns].reduce((t, r) => t + r.costUsd, 0) * 1e5) / 1e5,
  };
  console.log(JSON.stringify(summary, null, 1));
  const handled = Object.fromEntries(cases.filter(c => !c.pass && HANDLED[c.id]).map(c => [c.id, HANDLED[c.id]]));
  fs.writeFileSync(path.join(HERE, '../eval.json'), `${JSON.stringify({ summary, cases, handled }, null, 1)}\n`);

  if (record) {
    const examples = { recorded: day, close: closes.mar_avb.events, ask: {} };
    for (const id of PRESETS) examples.ask[CASES.find(c => c.id === id).question] = asks[id].events;
    fs.writeFileSync(path.join(HERE, '../examples.json'), `${JSON.stringify(examples)}\n`);
    console.log('wrote examples.json');
  }
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});

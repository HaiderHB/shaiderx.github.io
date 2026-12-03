// The "How I know it works" eval: sends each of the 15 synthetic letters through the real extract route
// (fresh reads, at most 3 at a time), scores the typed record against the letter's ground truth field by
// field (logic.mjs scoreAuth) and writes eval.json (what the page shows) plus examples.json (the three
// sample letters' recorded runs, replayed in preview mode).
//
//   node src/pages/demo/finni/tools/run-eval.mjs <demo key> [base url] [id ...]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { LETTERS } from '../letters.mjs';
import { scoreAuth } from '../logic.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [key, base = 'http://localhost:3214', ...only] = process.argv.slice(2);
if (!key) throw new Error('usage: run-eval.mjs <demo key> [base url] [id ...]');
const CONCURRENCY = 3;
const day = new Date().toISOString().slice(0, 10);

// the route allows 12 requests a minute per IP: start one at most every 5.5 s
let nextSlot = 0;
async function slot() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + 5500;
  if (at > now) await new Promise(resolve => setTimeout(resolve, at - now));
}

async function extract(letter) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await slot();
    const response = await fetch(`${base}/api/demo/finni/extract/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-demo-key': key },
      body: JSON.stringify({ text: letter.text, letterId: letter.id, fresh: true }),
    });
    if (response.ok) {
      const events = (await response.text())
        .split('\n')
        .filter(Boolean)
        .map(line => JSON.parse(line));
      const done = events.find(event => event.type === 'done');
      const failed = events.find(event => event.type === 'error');
      if (done) return { ...done, items: events.filter(event => event.type === 'item').map(({ item, ms }) => ({ item, ms })) };
      console.warn(letter.id, failed?.error || 'no result', '- retrying');
      await new Promise(resolve => setTimeout(resolve, 4000 * (attempt + 1)));
      continue;
    }
    const data = await response.json().catch(() => ({}));
    if (response.status === 429 || response.status === 502) {
      console.warn(letter.id, response.status, data.error, '- retrying');
      await new Promise(resolve => setTimeout(resolve, 4000 * (attempt + 1)));
      continue;
    }
    throw new Error(`${letter.id}: ${response.status} ${data.error}`);
  }
  throw new Error(`${letter.id}: gave up`);
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

async function main() {
  const todo = LETTERS.filter(letter => !only.length || only.includes(letter.id));
  const results = [];
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const letter = queue.shift();
        const run = await extract(letter);
        const score = scoreAuth(run, letter.gold);
        results.push({ letter, run, score });
        console.log(
          `${letter.id.padEnd(9)} fields ${score.correct}/${score.fields}  wrong ${score.wrong} (caught ${score.caught}, silent ${score.silent})  false flags ${score.falseFlags}  ${run.ms} ms  $${run.costUsd.toFixed(5)}`
        );
        for (const row of score.rows.filter(r => !r.ok)) console.log(`   ✗ ${row.label}: got ${row.value} want ${row.expected} ${row.flagged ? '(flagged)' : 'SILENT'}`);
      }
    })
  );
  results.sort((a, b) => LETTERS.indexOf(a.letter) - LETTERS.indexOf(b.letter));

  const cases = results.map(({ letter, run, score }) => ({
    id: letter.id,
    client: letter.gold.clientName,
    payer: letter.payer,
    payerKind: letter.payerKind,
    hard: letter.hard,
    sample: letter.sample,
    fields: score.fields,
    correct: score.correct,
    wrong: score.wrong,
    caught: score.caught,
    silent: score.silent,
    falseFlags: score.falseFlags,
    flagged: run.stats.flagged,
    pass: score.pass,
    ms: run.ms,
    firstMs: run.firstMs,
    costUsd: Math.round(run.costUsd * 1e6) / 1e6,
    tokens: run.usage,
    misses: score.rows.filter(row => !row.ok),
    flags: run.flags.map(flag => ({ field: flag.field, label: flag.label, code: flag.code, text: flag.text })),
  }));

  const sum = name => cases.reduce((total, c) => total + c[name], 0);
  const summary = {
    recorded: day,
    letters: cases.length,
    passed: cases.filter(c => c.pass).length,
    fields: sum('fields'),
    correct: sum('correct'),
    wrong: sum('wrong'),
    caught: sum('caught'),
    silent: sum('silent'),
    falseFlags: sum('falseFlags'),
    medianMs: Math.round(median(cases.map(c => c.ms))),
    medianFirstMs: Math.round(median(cases.map(c => c.firstMs || 0))),
    p90Ms: Math.round([...cases.map(c => c.ms)].sort((a, b) => a - b)[Math.floor(cases.length * 0.9)] || 0),
    medianCostUsd: Math.round(median(cases.map(c => c.costUsd)) * 1e6) / 1e6,
    totalCostUsd: Math.round(sum('costUsd') * 1e5) / 1e5,
  };
  console.log(summary);

  if (!only.length) fs.writeFileSync(path.join(HERE, '../eval.json'), `${JSON.stringify({ summary, cases }, null, 1)}\n`);
  const examplesFile = path.join(HERE, '../examples.json');
  const examples = fs.existsSync(examplesFile) ? JSON.parse(fs.readFileSync(examplesFile, 'utf8')) : {};
  for (const { letter, run } of results) {
    if (!letter.sample) continue;
    examples[letter.id] = {
      recorded: day,
      items: run.items,
      firstMs: run.firstMs,
      record: run.record,
      fields: run.fields,
      services: run.services,
      flags: run.flags,
      stats: run.stats,
      ms: run.ms,
      costUsd: Math.round(run.costUsd * 1e6) / 1e6,
    };
  }
  fs.writeFileSync(examplesFile, `${JSON.stringify(examples, null, 1)}\n`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});

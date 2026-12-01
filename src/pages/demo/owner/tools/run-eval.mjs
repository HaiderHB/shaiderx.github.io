// The "How I know it works" eval: sends each of the 15 menu photos through the real extract route
// (fresh reads, at most 3 at a time), scores the typed menu against the gold list in menus.cjs and
// writes eval.json (what the page shows) plus examples.json (the four samples' recorded runs).
//
//   node src/pages/demo/owner/tools/run-eval.mjs <demo key> [base url] [id ...]
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { fileURLToPath } from 'url';
import { scoreMenu } from '../logic.mjs';

const require = createRequire(import.meta.url);
const { menus } = require('./menus.cjs');
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../../..');
const [key, base = 'http://localhost:3212', ...only] = process.argv.slice(2);
if (!key) throw new Error('usage: run-eval.mjs <demo key> [base url] [id ...]');
const CONCURRENCY = 3;
const day = new Date().toISOString().slice(0, 10);

// the route allows 12 requests a minute per IP: start one at most every 6 s
let nextSlot = 0;
async function slot() {
  const now = Date.now();
  const at = Math.max(now, nextSlot);
  nextSlot = at + 6000;
  if (at > now) await new Promise(resolve => setTimeout(resolve, at - now));
}

async function extract(menu) {
  const file = path.join(ROOT, 'public/demo-assets/owner/menus', `${menu.id}.jpg`);
  const image = `data:image/jpeg;base64,${fs.readFileSync(file).toString('base64')}`;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    await slot();
    const started = Date.now();
    const response = await fetch(`${base}/api/demo/owner/extract/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-demo-key': key },
      body: JSON.stringify({ image, sampleId: menu.id, fresh: true }),
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) return { ...data, roundTripMs: Date.now() - started };
    if (response.status === 429 || response.status === 502) {
      console.warn(menu.id, response.status, data.error, '- retrying');
      await new Promise(resolve => setTimeout(resolve, 3000 * (attempt + 1)));
      continue;
    }
    throw new Error(`${menu.id}: ${response.status} ${data.error}`);
  }
  throw new Error(`${menu.id}: gave up`);
}

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

async function main() {
  const todo = menus.filter(menu => !only.length || only.includes(menu.id));
  const results = [];
  const queue = [...todo];
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const menu = queue.shift();
        const run = await extract(menu);
        const score = scoreMenu(run.menu, menu.sections);
        results.push({ menu, run, score });
        console.log(
          `${menu.id.padEnd(10)} items ${score.found}/${score.gold}  prices ${score.pricesRight}/${score.found}  wrong ${score.wrong} (caught ${score.caught}, silent ${score.silent})  flags ${run.stats.flagged}  ${run.ms} ms  $${run.costUsd.toFixed(4)}`
        );
      }
    })
  );
  results.sort((a, b) => menus.indexOf(a.menu) - menus.indexOf(b.menu));

  const cases = results.map(({ menu, run, score }) => ({
    id: menu.id,
    restaurant: menu.restaurant,
    layout: menu.layout,
    hard: menu.hard,
    sample: Boolean(menu.sample),
    gold: score.gold,
    found: score.found,
    pricesRight: score.pricesRight,
    wrong: score.wrong,
    caught: score.caught,
    silent: score.silent,
    falseFlags: score.falseFlags,
    flagged: run.stats.flagged,
    options: score.options,
    optionHits: score.optionHits,
    pass: score.pass,
    ms: run.ms,
    costUsd: Math.round(run.costUsd * 1e5) / 1e5,
    tokens: run.usage,
    misses: score.rows.filter(row => !row.found || !row.priceOk),
    flags: run.flags.map(flag => ({ item: flag.item, field: flag.field, code: flag.code, text: flag.text })),
  }));

  const sum = key => cases.reduce((total, c) => total + c[key], 0);
  const summary = {
    recorded: day,
    menus: cases.length,
    passed: cases.filter(c => c.pass).length,
    items: sum('gold'),
    found: sum('found'),
    pricesRight: sum('pricesRight'),
    wrong: sum('wrong'),
    caught: sum('caught'),
    silent: sum('silent'),
    falseFlags: sum('falseFlags'),
    options: sum('options'),
    optionHits: sum('optionHits'),
    medianMs: Math.round(median(cases.map(c => c.ms))),
    medianCostUsd: Math.round(median(cases.map(c => c.costUsd)) * 1e5) / 1e5,
    totalCostUsd: Math.round(sum('costUsd') * 1e4) / 1e4,
  };
  console.log(summary);

  if (!only.length) {
    fs.writeFileSync(path.join(HERE, '../eval.json'), `${JSON.stringify({ summary, cases }, null, 1)}\n`);
  }
  const examplesFile = path.join(HERE, '../examples.json');
  const examples = fs.existsSync(examplesFile) ? JSON.parse(fs.readFileSync(examplesFile, 'utf8')) : {};
  for (const { menu, run } of results) {
    if (!menu.sample) continue;
    examples[menu.id] = {
      recorded: day,
      menu: run.menu,
      flags: run.flags,
      stats: run.stats,
      ms: run.ms,
      costUsd: Math.round(run.costUsd * 1e5) / 1e5,
    };
  }
  fs.writeFileSync(examplesFile, `${JSON.stringify(examples, null, 1)}\n`);
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});

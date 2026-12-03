// Records the re-authorization drafts the page replays in preview mode, through the real route.
//   node src/pages/demo/finni/tools/record-reauth.mjs <demo key> [base url]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [key, base = 'http://localhost:3214'] = process.argv.slice(2);
if (!key) throw new Error('usage: record-reauth.mjs <demo key> [base url]');

const out = { recorded: new Date().toISOString().slice(0, 10), runs: {} };
for (const authId of ['patterson', 'delgado']) {
  const response = await fetch(`${base}/api/demo/finni/reauth/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-demo-key': key },
    body: JSON.stringify({ authId }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${authId}: ${response.status} ${data.error}`);
  const { runId, cached, ...run } = data;
  out.runs[authId] = run;
  console.log(authId, run.ok ? 'ok' : 'FAILED CHECKS', `round ${run.rounds}`, `${run.ms} ms`, `$${run.costUsd.toFixed(5)}`);
  console.log(run.paragraphs.join('\n\n'));
  for (const check of run.checks) console.log('  ', check.status, check.label, '-', check.detail);
}
fs.writeFileSync(path.join(HERE, '../reauth-example.json'), `${JSON.stringify(out, null, 1)}\n`);

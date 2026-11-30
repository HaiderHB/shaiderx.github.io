// Records the win-back example: one call to the real campaign route per segment, saved to
// campaign-example.json (what preview mode replays). One at a time.
//   node src/pages/demo/owner/tools/record-campaign.mjs <demo key> [base url]
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [key, base = 'http://localhost:3212'] = process.argv.slice(2);
if (!key) throw new Error('usage: record-campaign.mjs <demo key> [base url]');

const out = { recorded: new Date().toISOString().slice(0, 10), runs: {} };
for (const segment of ['regulars', 'occasional', 'once']) {
  const started = Date.now();
  const response = await fetch(`${base}/api/demo/owner/campaign/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-demo-key': key },
    body: JSON.stringify({ segment }),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(`${segment}: ${response.status} ${data.error}`);
  console.log(segment, data.offerId, `${Date.now() - started} ms`, data.rounds, 'round(s)');
  console.log(' ', data.checks.map(check => `${check.id}:${check.status}`).join(' '));
  console.log('  SMS:', data.draft.sms);
  console.log('  Subject:', data.draft.emailSubject);
  out.runs[segment] = data;
}
fs.writeFileSync(path.join(HERE, '../campaign-example.json'), `${JSON.stringify(out, null, 1)}\n`);

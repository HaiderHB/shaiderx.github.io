// Re-applies the current code checks (logic.mjs buildAuth) to the recorded LLM output in examples.json,
// without calling the LLM again. Run after changing a check.
//   node src/pages/demo/finni/tools/rebuild-examples.mjs
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { letterById } from '../letters.mjs';
import { assemble, buildAuth } from '../logic.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const file = path.join(HERE, '../examples.json');
const examples = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const [id, example] of Object.entries(examples)) {
  const built = buildAuth(assemble(example.items.map(entry => entry.item)), letterById(id).text);
  Object.assign(example, { record: built.record, fields: built.fields, services: built.services, flags: built.flags, stats: built.stats });
  console.log(id, built.flags.map(flag => `${flag.field}:${flag.code}`).join(', ') || 'no flags');
}
fs.writeFileSync(file, `${JSON.stringify(examples, null, 1)}\n`);

// Runs the close or one question straight against the LLM, without the API route (for prompt work).
// Reads FAL_API_KEY (and DEMO_LLM_MODEL) from the environment or .env.local.
//
//   node src/pages/demo/vena-close/tools/dry-run.mjs close [AvB|AvF] [redteam]
//   node src/pages/demo/vena-close/tools/dry-run.mjs ask "Why is Marketing over budget in Q1?"
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runAsk, runClose } from '../agent.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(HERE, '../../../../../.env.local');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^"|"$/g, '');
  }
}
const MODEL = process.env.DEMO_LLM_MODEL || 'deepseek/deepseek-v3.2';

async function callModel({ system, messages, tools, toolChoice = 'auto', maxTokens = 600 }) {
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const response = await fetch('https://fal.run/openrouter/router/openai/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Key ${process.env.FAL_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: system }, ...messages], tools, tool_choice: toolChoice, max_tokens: maxTokens, temperature: 0 }),
    });
    if (!response.ok) {
      const body = await response.text();
      if (response.status === 429 || response.status >= 500 || /upstream|no output/i.test(body)) {
        await new Promise(resolve => setTimeout(resolve, 1500 * (attempt + 1)));
        continue;
      }
      throw new Error(`llm ${response.status}: ${body.slice(0, 200)}`);
    }
    const data = await response.json();
    const message = data.choices?.[0]?.message || {};
    return {
      content: message.content || '',
      toolCalls: (message.tool_calls || []).map((call, i) => {
        let args = {};
        try {
          args = JSON.parse(call.function?.arguments || '{}');
        } catch {
          args = {};
        }
        return { id: call.id || `call_${i}`, name: call.function?.name, args };
      }),
      usage: { input: data.usage?.prompt_tokens || 0, output: data.usage?.completion_tokens || 0 },
    };
  }
  throw new Error('llm: gave up after retries');
}

const [mode = 'close', arg, flag] = process.argv.slice(2);
const emit = event => {
  if (event.t === 'stepDone') console.log(`  #${event.id} ${event.status} ${event.ms}ms ${event.summary || ''}`);
  if (event.t === 'step') console.log(`> #${event.step.id} ${event.step.kind} ${event.step.name} ${JSON.stringify(event.step.args || {})}`);
};
if (mode === 'close') {
  const run = await runClose({ pair: arg === 'AvF' ? 'actual_vs_forecast' : 'actual_vs_budget', redteam: flag === 'redteam' || arg === 'redteam', callModel, emit });
  for (const d of run.drafts) console.log(`\n[${d.status}] ${d.cell_ref}\n  ${d.text}\n  cites ${JSON.stringify(d.citations)}\n  ${d.reason}`);
  console.log({ ms: run.ms, usage: run.usage, cost: run.costUsd.toFixed(5), tools: run.toolCalls, llm: run.llmCalls });
} else {
  const run = await runAsk({ question: arg, callModel, emit });
  console.log('\n', run.answer.text, '\n blocked:', run.answer.blocked, ' sources:', run.answer.sources, ' dropped:', run.answer.droppedSources, ' idk:', run.answer.idk);
  console.log({ ms: run.ms, usage: run.usage, cost: run.costUsd?.toFixed(5), tools: run.toolCalls, llm: run.llmCalls });
}

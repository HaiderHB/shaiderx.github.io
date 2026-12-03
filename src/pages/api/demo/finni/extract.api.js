// POST /api/demo/finni/extract/ { text, letterId?, fresh? } -> NDJSON stream
//   {"type":"item","item":{...},"ms":1840}   one per field / CPT line, the moment the LLM has read it
//   {"type":"done", record, fields, services, flags, stats, ms, firstMs, usage, costUsd, cached}
//   {"type":"error", error}
// The LLM reads one payer authorization letter (numbered lines) and answers one compact JSON object per
// line; code checks each line's shape, assembles the record, converts hours to units and decides which
// fields a person must confirm (logic.mjs). The same letter text is read once (cached 7 days).
import { COST, clampText, demoApi, startStream } from 'demos/api';
import { SYSTEM, assemble, buildAuth, costUsd, numberLines, parseItems } from 'pages/demo/finni/logic.mjs';
import { cacheKey, randomId, readCache, streamLines, trace, writeCache } from './server';

export const config = { api: { bodyParser: { sizeLimit: '48kb' } } };

const MAX_CHARS = 6000;
const MAX_LINES = 80;

function readInput(req) {
  const text = clampText(req.body?.text, MAX_CHARS)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .slice(0, MAX_LINES)
    .map(line => line.slice(0, 160).replace(/\s+$/, ''))
    .join('\n')
    .trim();
  return {
    text,
    letterId: clampText(req.body?.letterId, 24).replace(/[^a-z-]/g, '') || null,
    // the eval script re-reads letters to time them; the page never sets it
    fresh: req.body?.fresh === true,
  };
}

export default demoApi(
  async (req, res) => {
    const { text, letterId, fresh } = readInput(req);
    if (text.length < 80) {
      return res.status(400).json({ error: 'Paste or drop the text of an authorization letter (at least a few lines).', code: 'input' });
    }
    const runId = randomId('auth');
    const key = cacheKey('extract', text);
    const stream = startStream(res);
    const send = event => stream.write(`${JSON.stringify(event)}\n`);
    try {
      let read = fresh ? null : await readCache(key);
      const cached = Boolean(read);
      const items = [];
      if (read) {
        for (const line of read.lines) {
          for (const item of parseItems(line.text)) {
            items.push(item);
            send({ type: 'item', item, ms: line.ms });
          }
        }
      } else {
        read = await streamLines({
          system: SYSTEM,
          user: numberLines(text),
          onLine: (line, ms) => {
            for (const item of parseItems(line)) {
              items.push(item);
              send({ type: 'item', item, ms });
            }
          },
        });
        await writeCache(key, read);
      }
      const built = buildAuth(assemble(items), text);
      if (!items.length || !built.record.clientName) {
        trace('extract_invalid', { runId, letterId, items: items.length, errors: built.errors.slice(0, 6) });
        send({ type: 'error', error: 'That text did not read as an authorization letter. Try one of the samples.' });
        return stream.end();
      }
      trace('extract', { runId, letterId, flagged: built.stats.flagged, cached, ms: read.ms });
      send({
        type: 'done',
        runId,
        letterId,
        ...built,
        ms: read.ms,
        firstMs: read.firstMs,
        usage: read.usage,
        costUsd: costUsd(read.usage),
        cached,
      });
    } catch (error) {
      console.error('[finni extract]', runId, error);
      trace('extract_error', { runId, message: String(error.message || error).slice(0, 200) });
      send({ type: 'error', error: 'The letter reader is busy right now. Try again in a moment, or replay a sample.' });
    }
    return stream.end();
  },
  {
    cost: async req => {
      const { text, fresh } = readInput(req);
      if (text.length < 80) return COST.free;
      return !fresh && (await readCache(cacheKey('extract', text))) ? COST.free : COST.llm;
    },
    requireKey: true,
  }
);

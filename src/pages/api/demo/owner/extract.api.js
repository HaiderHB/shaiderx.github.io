// POST /api/demo/owner/extract/ { image: data URL, sampleId?, fresh? } -> { menu, flags, stats, ms, usage, costUsd }
// The vision model reads a photo of a paper menu into JSON (schema-constrained); code then validates it
// into a typed menu, parses every price as a number and runs the confidence checks that decide which
// fields the owner must confirm. The same image is read once (cached); a repeat costs nothing.
import { COST, clampText, demoApi } from 'demos/api';
import { buildMenu, costUsd } from 'pages/demo/owner/logic.mjs';
import { cachedExtraction, randomId, readImage, readMenu, trace } from './server';

export const config = { api: { bodyParser: { sizeLimit: '3mb' } } };

function readInput(req) {
  return {
    image: readImage(clampText(req.body?.image, 2_800_000)),
    sampleId: clampText(req.body?.sampleId, 24).replace(/[^a-z-]/g, '') || null,
    // the eval script re-reads cached images to time them; the page never sets it
    fresh: req.body?.fresh === true,
  };
}

export default demoApi(
  async (req, res) => {
    const { image, sampleId, fresh } = readInput(req);
    if (!image) {
      return res.status(400).json({ error: 'Send a PNG, JPEG or WebP menu photo under 2 MB.', code: 'input' });
    }
    const runId = randomId('menu');
    const started = Date.now();
    try {
      const read = await readMenu(image, { fresh });
      const built = buildMenu(read.raw);
      if (!built.menu || built.errors.length) {
        trace('extract_invalid', { runId, sampleId, errors: built.errors });
        return res.status(422).json({
          error: 'That photo did not read as a menu. Try a straighter, closer shot, or a sample.',
          code: 'invalid',
        });
      }
      trace('extract', {
        runId,
        sampleId,
        image: image.sha.slice(0, 12),
        items: built.stats.items,
        flagged: built.stats.flagged,
        cached: read.cached,
        ms: read.ms,
      });
      return res.status(200).json({
        runId,
        sampleId,
        menu: built.menu,
        flags: built.flags,
        stats: built.stats,
        ms: read.ms,
        totalMs: Date.now() - started,
        usage: read.usage,
        costUsd: costUsd(read.usage),
        cached: read.cached,
      });
    } catch (error) {
      console.error('[owner extract]', runId, error);
      trace('extract_error', { runId, message: String(error.message || error).slice(0, 200) });
      return res.status(502).json({
        error: 'The menu reader is busy or could not read this photo. Try again in a moment, or pick a sample.',
        code: 'upstream',
      });
    }
  },
  {
    cost: async req => {
      const { image, fresh } = readInput(req);
      if (!image) return COST.free;
      return !fresh && (await cachedExtraction(image)) ? COST.free : COST.llm;
    },
    requireKey: true,
  }
);

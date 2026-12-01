// POST /api/demo/owner/campaign/ { segment } -> { audience, offers, draft, checks, ms }
// Code computes the win-back audience from the (fictional) order history; a fast decision model picks
// the offer for each segment with its probabilities; the LLM drafts the SMS and email for the chosen
// segment; code checks the draft (length, opt-out, the decided offer and code, real dishes only, no
// invented prices) and sends it back once with the failures if any check fails. Nothing is sent.
import { COST, clampText, demoApi } from 'demos/api';
import { askJev, chat, DEMO_LLM, jevQuestion } from 'demos/models';
import { cached } from 'demos/store';
import {
  DRAFT_SYSTEM,
  OFFER_IDS,
  OFFER_QUESTION,
  checkDraft,
  draftBrief,
  readDraft,
} from 'pages/demo/owner/campaign.mjs';
import { SEGMENTS, winBackAudience } from 'pages/demo/owner/orders.mjs';
import { CACHE_SECONDS, VERSION, hash, randomId, trace, withRetry } from './server';

export const config = { api: { bodyParser: { sizeLimit: '8kb' } }, maxDuration: 60 };

const LLM_MODEL = DEMO_LLM.model();

function segmentState(segment) {
  return {
    segment: segment.label,
    customers: segment.customers,
    ordersEachOnAverage: Math.round((segment.orders / Math.max(1, segment.customers)) * 10) / 10,
    averageTicketUsd: Math.round(segment.avgTicket),
    daysSinceLastOrderAverage: segment.avgDaysSince,
    theyOrderMost: segment.topItems.map(item => item.name),
  };
}

/** One decision call: an offer for each segment, with probabilities. Cached (the data is fixed). */
async function pickOffers(audience) {
  return cached(`owner:offers:${hash(VERSION, JSON.stringify(audience.segments.map(segmentState)))}`, CACHE_SECONDS, async () => {
    const started = Date.now();
    const questions = Object.fromEntries(
      audience.segments.map(segment => [
        segment.id,
        jevQuestion.choice(`${OFFER_QUESTION.instructions} Segment: ${segment.label}.`, OFFER_QUESTION.criteria),
      ])
    );
    const state = Object.fromEntries(audience.segments.map(segment => [segment.id, segmentState(segment)]));
    const { answers } = await withRetry(() => askJev(state, questions));
    const offers = {};
    for (const segment of audience.segments) {
      const answer = answers[segment.id] || {};
      offers[segment.id] = {
        choice: OFFER_IDS.includes(answer.choice) ? answer.choice : 'dessert',
        probabilities: answer.probabilities || null,
        confidence: answer.confidence ?? null,
      };
    }
    return { offers, ms: Date.now() - started };
  });
}

async function draftOnce(brief, fix) {
  const content = fix
    ? `${JSON.stringify(brief)}\n\nYour last draft failed these checks; fix them and return the full JSON again:\n${fix}`
    : JSON.stringify(brief);
  const text = await withRetry(() =>
    chat({
      provider: DEMO_LLM.provider,
      model: LLM_MODEL,
      system: DRAFT_SYSTEM,
      messages: [{ role: 'user', content }],
      maxTokens: 700,
      temperature: 0.4,
      json: true,
    })
  );
  const match = String(text).match(/\{[\s\S]*\}/);
  return readDraft(match ? JSON.parse(match[0]) : {});
}

export default demoApi(
  async (req, res) => {
    const segmentId = clampText(req.body?.segment, 20);
    if (!SEGMENTS[segmentId]) return res.status(400).json({ error: 'Pick a segment.', code: 'input' });
    const runId = randomId('camp');
    const started = Date.now();
    const audience = winBackAudience();
    const segment = audience.segments.find(item => item.id === segmentId);
    try {
      const decided = await pickOffers(audience);
      const offerId = decided.offers[segmentId].choice;
      const brief = draftBrief(segment, offerId);
      const result = await cached(`owner:draft:${hash(VERSION, LLM_MODEL, JSON.stringify(brief))}`, CACHE_SECONDS, async () => {
        const draftStarted = Date.now();
        let draft = await draftOnce(brief);
        let checks = checkDraft(draft, segment, offerId);
        const first = checks;
        let rounds = 1;
        const failed = checks.filter(check => check.status === 'fail');
        if (failed.length) {
          draft = await draftOnce(brief, failed.map(check => `- ${check.label}: ${check.detail}`).join('\n'));
          checks = checkDraft(draft, segment, offerId).map(check => ({
            ...check,
            status: check.status === 'pass' && first.find(f => f.id === check.id)?.status === 'fail' ? 'fixed' : check.status,
          }));
          rounds = 2;
        }
        return { draft, checks, rounds, ms: Date.now() - draftStarted };
      });
      trace('campaign', { runId, segmentId, offerId, rounds: result.rounds, failed: result.checks.filter(c => c.status === 'fail').map(c => c.id) });
      return res.status(200).json({
        runId,
        segment: segmentId,
        offers: decided.offers,
        decideMs: decided.ms,
        offerId,
        code: brief.code,
        ...result,
        totalMs: Date.now() - started,
      });
    } catch (error) {
      console.error('[owner campaign]', runId, error);
      trace('campaign_error', { runId, message: String(error.message || error).slice(0, 200) });
      return res.status(502).json({ error: 'The campaign writer is busy. Try again in a moment.', code: 'upstream' });
    }
  },
  { cost: COST.decision + COST.llm }
);

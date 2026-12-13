// Vena Solutions capture script (kit 2.1, launch format). Run from video/:
//   PLAYWRIGHT_PATH=<folder with node_modules/playwright> node films/vena-close/capture/record.cjs flow
// Then: npm run footage -- films/vena-close flow
//
// The demo runs from a production build of this worktree (next build && next start -p 3160), opened WITHOUT a
// key, so the page is in preview mode: "Run March close" replays a close recorded through the real close route
// on 2026-12-13 (the page replays it 3x faster and says so), and the Q1 question replays a run recorded through
// the real ask route the same day. Approve, the commentary grid and the audit log are plain page state and code.
// No model calls are made while recording.
//
// One continuous take, `flow` (marks in brackets):
//   [top]        the top of the page (what backdrop)
//   [ready]      the control bar and the empty result column (problem backdrop)
//   [run]        Run March close pressed: the trace streams, the ranked variances appear      (H1)
//   [drafted]    the Facilities draft is in, waiting on Approve
//   [draft]      the Facilities draft, scrolled up                                            (hook, H2)
//   [approve]    Approve and write pressed                                                    (H3)
//   [audit]      the commentary grid and the audit log                                        (H4)
//   [blocked]    the R&D draft, blocked by the permission check                               (F1a)
//   [injection]  the vendor note's instruction, flagged and ignored                           (F1b)
//   [ask]        the question box; the Q1 example pressed                                     (F2)
//   [answered]   the answer with its blocked figure and checks
//   [evals]      the eval tiles                                                               (proof)
const path = require("path");
if (!process.env.PLAYWRIGHT_PATH) {
  process.env.PLAYWRIGHT_PATH = "C:/Users/haide/AppData/Local/Temp/finni-scratch/node_modules/playwright";
}
const cap = require("../../../kit/scripts/capture.cjs");

const FILM = path.join(__dirname, "..");
const BASE = process.env.DEMO_URL || "http://127.0.0.1:3160/demo/vena-close/";
const VIEW = {
  viewport: { width: 1360, height: 765 },
  deviceScaleFactor: 2,
  cursor: { scale: 0.75, idleHide: 1200 },
  clickPause: 450,
  quality: 92,
};

// Invisible fixed boxes over part of a component (opacity 0, no pointer events: the footage is unchanged), so a
// shot and its spotlight can frame one clause at >= 1.5x. Built from source text (the sampler serializes them).
const zone = (id, rectSource) =>
  new Function(
    "d",
    "const box = (s) => { const e = typeof s === 'string' ? d.querySelector(s) : s; return e ? e.getBoundingClientRect() : null; };" +
      "const r = (function () { " + rectSource + " })(); if (!r) return null;" +
      "let el = d.getElementById('__kit_" + id + "'); if (!el) { el = d.createElement('div'); el.id = '__kit_" + id + "';" +
      "Object.assign(el.style, { position: 'fixed', pointerEvents: 'none', opacity: '0', zIndex: '-1' }); d.body.appendChild(el); }" +
      "Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: (r.right - r.left) + 'px', height: (r.bottom - r.top) + 'px' }); return el;"
  );

const FAC = '[data-cell^="FAC.6650"]';

const TRACK = {
  window: "main",
  control: '[data-kit="control"]',
  runButton: '[data-kit="run"]',
  // H1: the Facilities card's head, bars and the GL lines that drive it
  // (before the run: the same spot in the result column, where the card will appear)
  facTrace: zone("factrace", "const c = box('" + FAC + "'), g = box('" + FAC + " [data-kit=drivers]'); if (c && g) return { left: c.left, top: c.top, right: c.right, bottom: g.bottom + 6 }; const e = box('[class*=resultCol]'); return e ? { left: e.left, top: e.top, right: e.right, bottom: e.top + 340 } : null;"),
  // the draft card in the Facilities card
  facDraft: FAC + ' [data-kit="draft"]',
  // hook: the traced driver lines and the draft text under them
  hookZone: zone("hook", "const g = box('" + FAC + " [data-kit=drivers]'), t = box('" + FAC + " [data-kit=draft] [class*=draftText]'); return g && t ? { left: g.left, top: g.top - 4, right: g.right, bottom: t.bottom + 8 } : null;"),
  // the newest audit entry (the approval) with its old -> new diff
  auditLast: '[data-kit="audit"] li:last-child',
  grid: '[data-kit="grid"]',
  blocked: '[data-cell^="RND.6200"] [data-kit="blocked"]',
  injection: '[data-kit="injection"]',
  // the retrieved passages with the flagged one and the note under them
  injZone: (d) => d.querySelector('[data-kit="injection"]')?.parentElement,
  answer: '[data-kit="answer"]',
  answerText: (d) => d.querySelector('[data-kit="answer"] [class*="answerText"]'),
  // the answer text and the first check (the blocked figure)
  answerZone: zone("answer", "const t = d.querySelector('[data-kit=answer] [class*=answerText]'); const c = d.querySelector('[data-kit=answer] [aria-label=\"Checks on the answer\"] li'); const a = box(t), b = box(c); return a && b ? { left: a.left, top: a.top - 4, right: a.right, bottom: b.bottom + 4 } : a;"),
  evalstats: '[data-kit="evalstats"]',
  heroTop: (d) => d.querySelector("h1")?.parentElement,
};

async function flow() {
  const clip = await cap.startClip(Object.assign({ film: FILM, name: "flow", url: BASE, track: TRACK }, VIEW));
  const { page } = clip;
  await page.waitForSelector('[data-kit="run"]', { timeout: 30000 });
  await page.waitForTimeout(1200);
  await page.mouse.move(1346, 420);
  clip.setCursor(1346, 420);
  await page.waitForTimeout(1500);
  await clip.begin();

  clip.mark("top");
  await clip.wait(3600);

  // the control bar at y = 16: the run button and the empty result column
  await clip.scrollTo((await clip.docY('[data-kit="control"]')) - 16, 900);
  clip.mark("ready");
  await clip.wait(3400);
  await clip.click('[data-kit="run"]', { label: "run", move: 900 });
  await page.waitForSelector(FAC, { timeout: 20000 });
  clip.mark("ranked");
  await page.waitForSelector(FAC + ' [data-kit="draft"]', { timeout: 30000 });
  clip.mark("drafted");
  await clip.waitText("Run it again", { label: "done" });
  await clip.wait(1800);

  // the Facilities draft at y = 70
  await clip.scrollTo((await clip.docY(FAC + ' [data-kit="drivers"]')) - 60, 900);
  clip.mark("draft");
  await clip.wait(5200);
  await clip.click(FAC + ' [data-kit="draft"] button:has-text("Approve and write")', { label: "approve", move: 900 });
  await page.waitForSelector(FAC + ' [data-kit="draft"][data-status="approved"]', { timeout: 5000 });
  clip.mark("approved");
  await clip.wait(3600);

  // the grid and the audit log
  await clip.scrollTo((await clip.docY('[data-kit="audit"]')) - 40, 1000);
  clip.mark("audit");
  await clip.wait(1200);
  const lastY = await page.evaluate(() => {
    const el = document.querySelector('[data-kit="audit"] li:last-child');
    return el ? el.getBoundingClientRect().top + window.scrollY : null;
  });
  if (lastY) await clip.scrollTo(lastY - 300, 700);
  clip.mark("auditlast");
  await clip.wait(4600);

  // the blocked R&D draft
  await clip.scrollTo((await clip.docY('[data-cell^="RND.6200"] [data-kit="blocked"]')) - 260, 1000);
  clip.mark("blocked");
  await clip.wait(5000);

  // the vendor note's instruction, flagged
  await clip.scrollTo((await clip.docY('[data-kit="injection"]')) - 260, 1000);
  clip.mark("injection");
  await clip.wait(5000);

  // the question box: the Q1 example
  await clip.scrollTo((await clip.docY("#ask")) - 10, 1100);
  clip.mark("ask");
  await clip.wait(1400);
  await clip.click('button:has-text("Why is Marketing over in Q1?")', { label: "askclick", move: 900 });
  await page.waitForTimeout(600);
  // the mouse press sometimes does not reach the chip on this machine; the cursor is already on it, so a direct
  // click looks the same in the footage
  const started = await page.evaluate(() => !/Pick an example/.test(document.querySelector('[data-kit="answer"]')?.innerText || ""));
  if (!started) {
    console.log("[flow] chip press missed; clicking it directly");
    await page.locator('button:has-text("Why is Marketing over in Q1?")').first().click();
  }
  await page.waitForSelector('[data-kit="answer"] [aria-label="Checks on the answer"]', { timeout: 30000, state: "attached" });
  clip.mark("answered");
  await clip.wait(1200);
  const ansY = await clip.docY('[data-kit="answer"]');
  await clip.scrollTo(ansY - 40, 700);
  clip.mark("answer");
  await clip.wait(5600);

  // proof: the eval tiles
  await clip.scrollTo((await clip.docY('[data-kit="evalstats"]')) - 200, 1000);
  clip.mark("evals");
  await clip.wait(6200);
  await clip.finish();
}

const takes = { flow };
(async () => {
  const which = process.argv[2] || "flow";
  if (!takes[which]) throw new Error("unknown take " + which);
  await takes[which]();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

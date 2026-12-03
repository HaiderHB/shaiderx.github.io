// Finni Health capture script (kit 2.1, launch format). Run from video/:
//   PLAYWRIGHT_PATH=<folder with node_modules/playwright> node films/finni/capture/record.cjs flow
// Then: npm run footage -- films/finni flow
//
// The demo runs from a production build of the worktree (next build && next start -p 3160), opened WITHOUT a
// key, so the page is in preview mode: the letter read replays a run recorded through the real extract route on
// 2026-12-03 (replayed ~2x faster, labelled on the page), the re-auth draft replays a run recorded through the
// real reauth route the same day. No model calls are made while recording. Confirming a field, the tracker and
// the eval are plain page state and code.
//
// One continuous take, `flow` (marks in brackets):
//   [top]       the top of the page (what backdrop, proof alt)
//   [grid]      the letter and the typed record
//   [replay]    Replay pressed: fields stream in, each citing its line          (H1)
//   [read]      the read is done: the end date is flagged                         (hook, H2 letter lines, H3 flag)
//   [confirm]   "Use 04/05/2027": the field is confirmed                          (H4)
//   [tracker]   the tracker: Jordan Ellis's card and its flags                    (F2a)
//   [delgado]   Mia Delgado's card: expiring, units going unused                  (F2b)
//   [reauth]    Draft the re-authorization on Noah Patterson's card -> the section
//   [drafted]   the drafted request with clinician placeholders                   (F3a)
//   [checks]    the code checks under it                                          (F3b)
//   [evals]     the eval tiles                                                    (proof)
const path = require("path");
if (!process.env.PLAYWRIGHT_PATH) {
  process.env.PLAYWRIGHT_PATH = "C:/Users/haide/AppData/Local/Temp/finni-scratch/node_modules/playwright";
}
const cap = require("../../../kit/scripts/capture.cjs");

const FILM = path.join(__dirname, "..");
const BASE = process.env.DEMO_URL || "http://127.0.0.1:3160/demo/finni/";
const VIEW = {
  viewport: { width: 1360, height: 765 },
  deviceScaleFactor: 2,
  cursor: { scale: 0.75, idleHide: 1200 },
  clickPause: 450,
  quality: 92,
};

// Invisible fixed boxes over part of a tall component (opacity 0, no pointer events: the footage is unchanged), so
// a shot and its spotlight can frame it at >= 1.5x. Each is one self-contained function built from source text
// (the sampler serializes track functions into the page).
const zone = (id, rectSource) =>
  new Function(
    "d",
    "const box = (s) => { const e = typeof s === 'string' ? d.querySelector(s) : s; return e ? e.getBoundingClientRect() : null; };" +
      "const r = (function () { " + rectSource + " })(); if (!r) return null;" +
      "let el = d.getElementById('__kit_" + id + "'); if (!el) { el = d.createElement('div'); el.id = '__kit_" + id + "';" +
      "Object.assign(el.style, { position: 'fixed', pointerEvents: 'none', opacity: '0', zIndex: '-1' }); d.body.appendChild(el); }" +
      "Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: (r.right - r.left) + 'px', height: (r.bottom - r.top) + 'px' }); return el;"
  );

const TRACK = {
  window: "main",
  // the record card's six fields (they stream in during H1)
  fieldsZone: zone("fields", "const c = box('[data-kit=record]'), e = box('[data-kit=field-end_date]'); return c && e ? { left: c.left, top: c.top, right: c.right, bottom: e.top + 44 } : null;"),
  // the letter lines 8-26 (two of them disagree about the end date)
  linesZone: zone("lines", "const a = box('[data-kit=letter] [data-line=\"8\"]'), b = box('[data-kit=letter] [data-line=\"26\"]'), f = box('[data-kit=letter]'); return a && b && f ? { left: f.left, top: a.top - 6, right: f.right, bottom: b.bottom + 4 } : null;"),
  // the end-date row and its flag with the fix buttons
  flagZone: zone("flag", "const e = box('[data-kit=field-end_date]'), c = box('[data-kit=record]'); return e && c ? { left: c.left, top: e.top - 6, right: c.right, bottom: e.bottom + 6 } : null;"),
  // hook: the record's start/end rows, the flag, and the first service rows
  hookZone: zone("hook", "const s = box('[data-kit=field-auth_number]'), c = box('[data-kit=record]'), e = box('[data-kit=field-end_date]'); return s && c && e ? { left: c.left, top: s.top - 4, right: c.right, bottom: e.bottom + 70 } : null;"),
  // re-auth: the right column (the draft button, then the drafted request's text)
  draftZone: zone("draftz", "const q = d.querySelector('[data-kit=request]'); const col = q && q.parentElement && q.parentElement.children[1]; const r = box(col); const t = box('[data-kit=draft]'); if (!r) return null; return t && d.querySelector('[data-kit=approval]') ? { left: r.left, top: t.top - 8, right: r.right, bottom: t.bottom + 8 } : { left: r.left, top: r.top, right: r.right, bottom: r.top + 330 };"),
  checks: (d) => d.querySelector('[data-kit=approval] [aria-label="Checks on the draft"]') || d.querySelector('[data-kit=approval] ul'),
  letter: '[data-kit="letter"]',
  record: '[data-kit="record"]',
  readBtn: '[data-kit="read"]',
  endField: '[data-kit="field-end_date"]',
  authEllis: '[data-kit="auth-ellis"]',
  authDelgado: '[data-kit="auth-delgado"]',
  authPatterson: '[data-kit="auth-patterson"]',
  approval: '[data-kit="approval"]',
  draft: '[data-kit="draft"]',
  evalstats: '[data-kit="evalstats"]',
  heroTop: (d) => d.querySelector("h1")?.parentElement,
};

async function flow() {
  const clip = await cap.startClip(Object.assign({ film: FILM, name: "flow", url: BASE, track: TRACK }, VIEW));
  const { page } = clip;
  // pre-roll: the page replays the first letter on load; let it finish
  await page.waitForSelector('[data-kit="flag-end_date"]', { timeout: 30000 });
  await page.waitForTimeout(1500);
  await page.mouse.move(1346, 420);
  clip.setCursor(1346, 420);
  await page.waitForTimeout(1500);
  await clip.begin();

  clip.mark("top");
  await clip.wait(4200);

  // the read grid: the letter's top at y = 70
  await clip.scrollTo((await clip.docY('[data-kit="letter"]')) - 70, 900);
  clip.mark("grid");
  await clip.wait(1400);
  await clip.click('[data-kit="read"]', { label: "replay", move: 900 });
  await page.waitForSelector('[data-kit="flag-end_date"]', { timeout: 15000 });
  clip.mark("read");
  await clip.wait(9000); // hook, the letter lines and the flag are all cut from this hold

  await clip.click('[data-kit="fix-end_date"]', { label: "confirm", move: 900 });
  clip.mark("confirmed");
  await clip.wait(3800);

  // tracker: the cards' tops at y = 80
  await clip.scrollTo((await clip.docY('[data-kit="auth-ellis"]')) - 80, 1000);
  clip.mark("tracker");
  await clip.wait(5200);
  await clip.scrollTo((await clip.docY('[data-kit="auth-delgado"]')) - 80, 700);
  clip.mark("delgado");
  await clip.wait(5000);

  // re-auth: the Patterson card's button scrolls the page to the section
  await clip.scrollTo((await clip.docY('[data-kit="auth-patterson"]')) - 80, 700);
  await clip.wait(900);
  await clip.click('[data-kit="reauth-patterson"]', { label: "to-reauth", move: 800 });
  await clip.wait(1600);
  // the draft button's column at y = 70
  await clip.scrollTo((await clip.docY('[data-kit="request"]')) - 70, 500);
  clip.mark("reauth");
  await clip.wait(1400);
  await clip.click('[data-kit="draft"]', { label: "draft", move: 900 });
  await page.waitForSelector('[data-kit="approval"]', { timeout: 10000 });
  clip.mark("drafted");
  await clip.wait(5400);
  // the checks under the draft
  const checksY = await page.evaluate(() => {
    const el = document.querySelector('[data-kit=approval] [aria-label="Checks on the draft"]') || document.querySelector('[data-kit=approval] ul');
    return el ? el.getBoundingClientRect().top + window.scrollY : null;
  });
  if (checksY) await clip.scrollTo(checksY - 200, 700);
  clip.mark("checks");
  await clip.wait(4800);

  // proof: the eval tiles
  await clip.scrollTo((await clip.docY('[data-kit="evalstats"]')) - 160, 1000);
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

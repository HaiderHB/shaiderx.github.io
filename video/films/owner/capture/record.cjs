// Owner capture script (kit 2.1, launch format). Run from video/:
//   PLAYWRIGHT_PATH=<folder with node_modules/playwright> node films/owner/capture/record.cjs flow
// Then: npm run footage -- films/owner flow
//
// The demo runs from a production build of the worktree (next build && next start -p 3212), opened WITHOUT a
// key, so the page is in preview mode: every run shown is the page's recorded example (the menu read and the
// campaign were recorded through the real routes on 2026-11-30 and replay with a short wait). No model calls
// are made while recording. Confirming a price, the cart, scheduling (simulated) and the eval table are
// plain page state.
//
// One continuous take, `flow` (marks in brackets):
//   [top]       the top of the page (what backdrop, proof)
//   [grid]      the menu photo, the phone and the review card
//   [replay]    Replay the example pressed: the photo scans, the ordering page builds   (H1, H2, hook)
//   [confirm]   Confirm $32.00 on the coffee-ringed price                                  (H3)
//   [add]       Margherita 16" added from the open size sheet: the cart bar appears       (H4)
//   [draft]     Draft this campaign: the offer probabilities and the checks               (F2a)
//   [schedule]  Schedule under the text message: scheduled (simulated)                    (F2b)
//   [evals]     the eval stat tiles                                                        (F3a)
//   [olive]     the Olive & Thyme row: the failure case card                               (F3b)
//   [proof]     back to the top
const path = require("path");
if (!process.env.PLAYWRIGHT_PATH) {
  process.env.PLAYWRIGHT_PATH = path.resolve(__dirname, "../../../../../owner-scratch/node_modules/playwright");
}
const cap = require("../../../kit/scripts/capture.cjs");

const FILM = path.join(__dirname, "..");
const BASE = process.env.DEMO_URL || "http://localhost:3212/demo/owner/";
const VIEW = {
  viewport: { width: 1360, height: 765 },
  deviceScaleFactor: 2,
  cursor: { scale: 0.75, idleHide: 1200 },
  clickPause: 450,
  quality: 92,
  launch: { channel: "chrome" },
};


// Invisible fixed boxes over a region of the page (opacity 0, no pointer events: nothing in the footage changes),
// so a shot and its spotlight can frame part of a tall component. The sampler serializes each track function into
// the page, so every zone is built as one self-contained function from source text.
const zone = (id, rectSource) =>
  new Function(
    "d",
    "const box = (s) => { const e = d.querySelector(s); return e ? e.getBoundingClientRect() : null; };" +
      "const phone = () => { const e = d.querySelector('[data-kit=phone]'); return e && e.parentElement ? e.parentElement.getBoundingClientRect() : null; };" +
      "const r = (function () { " + rectSource + " })(); if (!r) return null;" +
      "let el = d.getElementById('__kit_" + id + "'); if (!el) { el = d.createElement('div'); el.id = '__kit_" + id + "';" +
      "Object.assign(el.style, { position: 'fixed', pointerEvents: 'none', opacity: '0', zIndex: '-1' }); d.body.appendChild(el); }" +
      "Object.assign(el.style, { left: r.left + 'px', top: r.top + 'px', width: (r.right - r.left) + 'px', height: (r.bottom - r.top) + 'px' }); return el;"
  );

// An invisible fixed box over the first four eval tiles (the whole row is too wide to show at 1.5x).
const evalTop = (d) => {
  const tiles = [...d.querySelectorAll('[data-kit="evalstats"] > div > *')].slice(0, 4);
  if (!tiles.length) return null;
  const a = tiles[0].getBoundingClientRect();
  const b = tiles[tiles.length - 1].getBoundingClientRect();
  let el = d.getElementById("__kit_evalTop");
  if (!el) {
    el = d.createElement("div");
    el.id = "__kit_evalTop";
    Object.assign(el.style, { position: "fixed", pointerEvents: "none", opacity: "0", zIndex: "-1" });
    d.body.appendChild(el);
  }
  Object.assign(el.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${b.right - a.left}px`, height: `${Math.max(a.height, b.height)}px` });
  return el;
};

const TRACK = {
  window: "main",
  hookZone: zone("hook", "const p = phone(), r = box('[data-kit=review]'); return p && r ? { left: p.left, top: p.top, right: r.right, bottom: p.top + 470 } : null;"),
  photoZone: zone("photo", "const p = box('[data-kit=photofit]'), b = box('[data-kit=read]'); return p && b ? { left: p.left, top: p.top + 200, right: p.right, bottom: b.bottom } : null;"),
  phoneZone: zone("phonez", "const p = phone(); return p ? { left: p.left, top: p.top, right: p.right, bottom: p.top + 490 } : null;"),
  cartZone: zone("cart", "const p = phone(), m = box('[data-kit=item-pizza--margherita]'); return p && m ? { left: p.left, top: Math.max(p.top, m.top - 8), right: p.right, bottom: p.bottom } : null;"),
  agentZone: zone("agentz", "const a = box('[data-kit=agent]'); return a ? { left: a.left, top: a.top + 120, right: a.right, bottom: a.top + 560 } : null;"),
  caseZone: zone("casez", "const c = box('[data-kit=case]'); return c ? { left: c.left, top: c.top + 100, right: c.right, bottom: Math.min(c.bottom, c.top + 540) } : null;"),
  heroTop: (d) => d.querySelector("h1")?.parentElement,
  photo: '[data-kit="photofit"]',
  readBtn: '[data-kit="read"]',
  phone: (d) => d.querySelector('[data-kit="phone"]')?.parentElement,
  review: '[data-kit="review"]',
  fixes: (d) => d.querySelector('[data-kit="review"] ul'),
  margherita: { sel: '[data-kit="item-pizza--margherita"]', clip: true },
  cartbar: '[data-kit="cartbar"]',
  agent: '[data-kit="agent"]',
  offer: '[data-kit="offer"]',
  draftBtn: '[data-kit="draft"]',
  sms: '[data-kit="sms"]',
  approval: '[data-kit="approval"]',
  evalTop,
  evalTable: '[data-kit="evaltable"]',
  caseCard: '[data-kit="case"]',
  miss: '[data-kit="miss"]',
  oliveRow: '[data-kit="eval-olive"]',
};

async function flow() {
  const clip = await cap.startClip(Object.assign({ film: FILM, name: "flow", url: BASE, track: TRACK }, VIEW));
  const { page } = clip;
  // pre-roll: the page plays its example on load; let it finish, then return to a fresh state
  await page.waitForSelector('[data-kit^="confirm-"]', { timeout: 30000 });
  await page.waitForTimeout(2200);
  await page.mouse.move(1346, 420);
  clip.setCursor(1346, 420);
  await page.waitForTimeout(1500);
  await clip.begin();

  clip.mark("top");
  await clip.wait(4200);

  // the build grid: photo top at y = 92
  await clip.scrollTo((await clip.docY('[data-kit="photofit"]')) - 92, 900);
  clip.mark("grid");
  await clip.wait(1400);
  await clip.click('[data-kit="read"]', { label: "replay", move: 900 });
  await page.waitForSelector('[data-kit="phone"] [data-appear]', { timeout: 10000 });
  clip.mark("built");
  await clip.wait(5200);

  // one tap on the flagged price
  await clip.click('[data-kit="confirm-secondi--veal-saltimbocca"]', { label: "confirm", move: 900 });
  await clip.wait(3600);

  // the phone: scroll its page to the pizzas, open the Margherita size sheet, choose 16"
  await page.evaluate(() => {
    const phone = document.querySelector('[data-kit="phone"]');
    const scroller = [...phone.querySelectorAll("div")].find((el) => el.scrollHeight > el.clientHeight + 20);
    const item = phone.querySelector('[data-kit="item-pizza--margherita"]');
    const top = item.offsetTop - 150;
    return new Promise((res) => {
      const start = scroller.scrollTop, d = top - start, s = performance.now();
      const step = (n) => {
        const p = Math.min(1, (n - s) / 700);
        scroller.scrollTop = start + d * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
        if (p < 1) requestAnimationFrame(step);
        else res();
      };
      requestAnimationFrame(step);
    });
  });
  await clip.click('[data-kit="item-pizza--margherita"] button[aria-label^="Add"]', { label: "open-sheet", move: 700 });
  await clip.click('[data-kit="item-pizza--margherita"] label:nth-of-type(2)', { label: "size", move: 500 });
  clip.mark("sheet");
  await clip.wait(1500);
  await clip.click('[data-kit="item-pizza--margherita"] button:has-text("Add ·")', { label: "add", move: 600 });
  await page.waitForSelector('[data-kit="cartbar"]');
  clip.mark("cart");
  await clip.wait(3600);

  // win-back: the agent card at y = 92
  await clip.scrollTo((await clip.docY('[data-kit="agent"]')) - 92, 1000);
  clip.mark("winback");
  await clip.wait(1400);
  await clip.click('[data-kit="draft"]', { label: "draft", move: 900 });
  await page.waitForSelector('[data-kit="approval"]', { timeout: 10000 });
  clip.mark("drafted");
  await clip.wait(5000);

  // the text message and the approval card under it
  await clip.scrollTo((await clip.docY('[data-kit="sms"]')) - 92, 900);
  clip.mark("msgs");
  await clip.wait(1400);
  await clip.click('[data-kit="approval"] button:has-text("Schedule")', { label: "schedule", move: 900 });
  await clip.wait(3800);

  // evals: the stat tiles
  await clip.scrollTo((await clip.docY('[data-kit="evalstats"]')) - 92, 1000);
  clip.mark("evals");
  await clip.wait(4200);
  // the case card at y = 92; show a passing menu first, then the failure case
  await clip.scrollTo((await clip.docY('[data-kit="case"]')) - 92, 800);
  await clip.click('[data-kit="eval-nonna"]', { label: "nonna-row", move: 700 });
  await clip.wait(1200);
  clip.mark("case");
  await clip.wait(1300);
  await clip.click('[data-kit="eval-olive"]', { label: "olive", move: 900 });
  await clip.wait(4800);

  await clip.scrollTo(0, 1000);
  clip.mark("proof");
  await clip.wait(5500);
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

// Float capture script (kit 2.1, launch format). Run from video/: node films/float/capture/record.cjs [flow]
// Then: npm run footage -- films/float flow   (assets/footage/flow.mp4 + data/clips/flow.json)
//
// The demo runs from a production build of this branch (next build && next start -p 3211) with the review
// key in the link, so approvals go to the real action route. The preset question replays the run recorded
// through the live route on 2026-11-30 (the page labels it "Example run"); the drawer, the approval, the
// retry, the audit log and the eval panel are the real page. No live LLM calls.
// Windows: branded Chrome (channel "chrome"); PLAYWRIGHT_PATH points at a scratch install of playwright.
//
// One continuous take, `flow`. The script pins the card a shot is about (keeps its top at a fixed height while
// the layout changes); the clicks the viewer sees are real cursor clicks. Nothing on the page is altered.
//   ask      the ask grid pinned; the "Why did software jump?" preset clicked: plan and tool calls stream, the answer lands
//   drawer   the first figure chip clicked: the charges behind it, with their sum
//   view     the generated chart (month-over-month drivers) pinned, held
//   approve  the proposed card limit pinned; Approve clicked: applied once, with its idempotency key
//   retry    "Send the approval again" clicked: replayed, no second change
//   evals    the eval panel: pass rate, latency, cost, the 15 questions; then the failure case
//   top      the top of the page (proof)
const fs = require("fs");
const path = require("path");
if (!process.env.PLAYWRIGHT_PATH) process.env.PLAYWRIGHT_PATH = path.join(__dirname, "../../../../.scratch/pw/node_modules/playwright");
const cap = require("../../../kit/scripts/capture.cjs");

const FILM = path.join(__dirname, "..");
const KEY = (() => {
  try {
    return fs.readFileSync(path.join(__dirname, "../../../../.scratch/keys.txt"), "utf8").match(/review=(\S+)/)[1];
  } catch {
    return process.env.DEMO_KEY || "";
  }
})();
const BASE = (process.env.DEMO_URL || "http://localhost:3211/demo/float/") + (KEY ? `?k=${KEY}` : "");
const VIEW = {
  viewport: { width: 1360, height: 765 },
  deviceScaleFactor: 2,
  cursor: { scale: 0.75, idleHide: 1200 },
  clickPause: 450,
  quality: 92,
  ...(process.platform === "win32" ? { launch: { channel: "chrome" } } : {}),
};

// window.__pin(selector, y): keep the element's top at viewport y while the layout above it changes.
const PIN_JS = `
window.__pin = (sel, y) => {
  if (window.__unpin) window.__unpin();
  const fix = () => {
    const el = document.querySelector(sel);
    if (!el) return;
    const top = el.getBoundingClientRect().top;
    if (Math.abs(top - y) > 0.25) window.scrollTo({ top: window.scrollY + top - y, behavior: "instant" });
  };
  const mo = new MutationObserver(fix);
  mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true });
  window.__unpin = () => { mo.disconnect(); window.__unpin = null; };
  fix();
};`;

const c = (name) => `[class*="Float_${name}__"]`;
const TRACK = {
  hero: '[class*="DemoLayout_hero__"]',
  askCard: c("askCard"),
  presets: `${c("askCard")} ${c("presets")}`,
  trace: c("traceCard"),
  calls: c("calls"),
  drawerHead: c("drawerHead"),
  answer: c("answerCard"),
  answerText: c("answerText"),
  view: `${c("answerCard")} figure`,
  guards: c("guards"),
  drawer: c("drawer"),
  action: "article[data-status]",
  diff: c("diff"),
  limit: `article[data-status] ${c("preview")}`,
  applied: c("applied"),
  audit: "#audit",
  evalStats: '#evals [class*="Stat_grid"]',
  cases: c("cases"),
  failCard: c("failCard"),
  heroTile: c("heroTile"),
};

const PARK = [1350, 600];
const pin = (page, sel, y = 84) => page.evaluate(([s, v]) => window.__pin(s, v), [sel, y]);
const unpin = (page) => page.evaluate(() => window.__unpin && window.__unpin());
const seen = (page, sel) => page.waitForSelector(sel, { timeout: 30000 });
const answerLanded = (page) => page.waitForSelector(c("guards"), { timeout: 30000 });

async function park(clip) {
  await clip.page.mouse.move(PARK[0], PARK[1]);
  clip.setCursor(PARK[0], PARK[1]);
}

async function flow() {
  const clip = await cap.startClip(Object.assign({ film: FILM, name: "flow", url: BASE, track: TRACK, init: PIN_JS }, VIEW));
  const { page } = clip;
  await answerLanded(page); // the on-load replay (pre-roll)
  await page.waitForTimeout(1200);
  await pin(page, "#ask", 84);
  await park(clip);
  await page.waitForTimeout(1500);
  await clip.begin();

  // ask: ONE action: the preset question
  clip.mark("ask-still");
  await clip.wait(1300);
  await clip.click(page.getByRole("button", { name: "Why did software jump?", exact: true }), { label: "ask", move: 900 });
  await page.waitForFunction(() => !document.querySelector('[class*="Float_guards__"]'), null, { timeout: 10000, polling: 20 });
  await answerLanded(page);
  clip.mark("answer-landed");
  await park(clip);
  await clip.wait(8000);

  // drawer: ONE action: the first figure chip
  await clip.click(page.locator('button[class*="Float_fact__"]').first(), { label: "chip", move: 800 });
  await seen(page, c("drawer"));
  clip.mark("drawer-landed");
  await clip.wait(6500);
  await page.keyboard.press("Escape");
  await park(clip);

  // view: the generated chart, pinned and held
  await pin(page, `${c("answerCard")} figure`, 110);
  clip.mark("view-still");
  await clip.wait(7000);

  // approve: the proposed action pinned; ONE action: Approve
  await pin(page, "article[data-status]", 90);
  clip.mark("approve-still");
  await clip.wait(1400);
  await clip.click(page.locator("article[data-status]").getByRole("button", { name: "Approve" }), { label: "approve", move: 900 });
  await seen(page, c("applied"));
  clip.mark("approve-landed");
  await park(clip);
  await clip.wait(6500);

  // retry: the applied box pinned higher; ONE action: send the approval again
  await pin(page, c("applied"), 260);
  clip.mark("retry-still");
  await clip.wait(1400);
  await clip.click(page.getByRole("button", { name: /Send the approval again/ }), { label: "retry", move: 700 });
  await page.waitForFunction(() => /no second change/.test(document.querySelector('[class*="Float_applied__"]')?.innerText || ""), null, { timeout: 15000, polling: 20 });
  clip.mark("retry-landed");
  await park(clip);
  await clip.wait(6500);

  // audit: the log with the approval, the change and the replay
  await pin(page, "#audit", 84);
  clip.mark("audit-still");
  await clip.wait(6000);

  // evals: the panel, then the failure case
  await pin(page, "#evals", 84);
  clip.mark("evals-still");
  await clip.wait(7000);
  await pin(page, c("failCard"), 120);
  clip.mark("fail-still");
  await clip.wait(7000);

  // top: the page after it all (proof)
  await unpin(page);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  clip.mark("top");
  await clip.wait(7500);
  await clip.finish();
}

const takes = { flow };
(async () => {
  const which = process.argv[2] || "flow";
  if (!takes[which]) throw new Error("unknown take " + which + " (" + Object.keys(takes).join(", ") + ")");
  fs.mkdirSync(path.join(FILM, "raw"), { recursive: true });
  await takes[which]();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

# Owner demo: menu photo to online ordering, in seconds

An unofficial prototype for Owner.com, by Haider Bokhari. Live at `/demo/owner/?k=<key>` (unlisted, noindex).
Every restaurant, menu, customer and order here is fictional.

## What is on the page

1. **Menu photo → ordering page (hero).** Pick one of four sample menu photos (or upload one with a key).
   A vision model reads the photo into JSON shaped by a schema; code validates it into a typed menu
   (sections, dishes, descriptions, prices as numbers, sizes and add-ons), and a mobile ordering page renders
   from it at once: categories, item cards, size / add-on choices, a cart. Fields the reader was unsure of, and
   prices code finds suspicious, are flagged: the dish shows "Price to confirm" and cannot be ordered until the
   owner taps **Confirm** (or sets the price, or hides the dish). Publishing is simulated.
2. **Win-back campaign.** A seeded, fictional order history for Nonna Rosa's (197 orders, 64 customers).
   Code finds who has not ordered in 45+ days and splits them into three segments; a fast decision model picks
   an offer per segment with its probabilities; the LLM drafts an SMS body and an email with real dishes; code
   appends the link and opt-out and checks the draft (SMS length with a long name filled in, opt-out, the
   decided offer / code / expiry, real dishes only, no invented prices, email length). A failed check sends the
   draft back once with the failures. "Schedule" is simulated: nothing is sent.
3. **How I know it works.** 15 menu photos with gold item / price lists, run through the same route as the page
   (`tools/run-eval.mjs`): item recall, exact price match, wrong prices that would go live unflagged, median
   latency and cost per menu, the failure case and the checks that fired. Precomputed on 2026-11-30.

## How a read works

`POST /api/demo/owner/extract/ { image }` (`extract.api.js`, `server.js`, `logic.mjs`)

- One vision call with structured output (`MENU_SCHEMA`, `EXTRACT_PROMPT`); prices come back as the printed text.
- `buildMenu()` in code: parses "$14.50", "14½", "+5", "MP"; pulls add-ons out of descriptions and section notes
  ("add burrata +5", "Gluten-free pasta available +3"); flags unsure fields, market / missing / unreadable prices,
  prices out of line with their section's median (a misattached price on a two-column menu), duplicates.
- The same image is read once (cached 7 days). 429 / 5xx from the provider retry with backoff.
- Cost: about $0.002-0.004 a menu (tokens × list price, shown on the page).

## Modes

- **No key (preview):** sample menus replay runs recorded through the real route on 2026-11-30
  (`examples.json`, written by `tools/run-eval.mjs`); the campaign replays `campaign-example.json`
  (`tools/record-campaign.mjs`). Both are labelled "Example run, recorded Nov 30, 2026".
- **With a key:** "Read this menu live" and "Draft this campaign live" call the routes (`COST.llm`;
  `COST.decision + COST.llm`).

## Assumptions

- Menu photos: I composed the 15 menus in HTML and rendered them as phone photos (tilt, blur, glare, a coffee
  ring, a crease, low resolution) with `tools/make-menus.cjs`, so the gold lists are exact. No real menus.
- 45 days = lapsed (from the brief). Segment rules are simple and stated on the page.
- Prices in USD; one price per size; add-ons are a flat "+N".

## What I cut

- Real publishing, payments, SMS / email sending, POS sync, photos of dishes, multi-page menus, modifier
  groups with min/max rules, taxes, hours from the menu.
- The eval covers rendered photos only; there is no hand-photographed set.

## With real data

- A gold set of real menus (photos from onboarding plus the menus the team built by hand) and the eval in CI.
- Use the owner's confirmations as labels: which flags were real, which prices were misread, per layout.
- The POS / existing menu as a second source to cross-check prices instead of the section-median heuristic.
- Campaign: real consent flags, send-time from order history, holdout groups to measure lift.

## Env vars

`GOOGLE_API_KEY` (vision), `FAL_API_KEY` (LLM), `JEV_API_KEY` (decision model); budgets as in `src/demos/README.md`.

## Testing

```sh
node src/pages/demo/owner/tools/make-menus.cjs            # PLAYWRIGHT_PATH=<folder with playwright>
node src/pages/demo/owner/tools/run-eval.mjs <key>          # against next dev / start on :3212
node src/pages/demo/owner/tools/record-campaign.mjs <key>
```

## Take-down

Delete `src/pages/demo/owner/`, `src/pages/api/demo/owner/`, `public/demo-assets/owner/`,
`public/demo-videos/owner.mp4`, `video/films/owner/` and the `owner` entries in `src/demos/keys.json`.

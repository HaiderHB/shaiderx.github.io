# Finni Health demo: prior-auth tracker agent

An unofficial prototype for Finni Health, by Haider Bokhari. Live at `/demo/finni/?k=<key>` (unlisted, noindex).
It answers one piece of customer evidence: a Finni practice owner in a published case study spent about 55 hours a
month tracking prior authorizations in a spreadsheet. Every payer, client, member ID and number here is fictional
sample data.

Scaffolded on 2026-12-03 with `node scripts/new-demo.js finni "Finni Health"`; components come from `src/demos/ui`
(this demo added `SourceText` and `UsageBar` to the kit).

## What is on the page

1. **Letter → typed record (hero).** Three sample payer letters (a commercial plan's table, a Medicaid MCO's prose
   in hours with a pending code, a military health plan's six-month letter with no printed end date). The LLM reads
   the numbered letter and streams one JSON object per field; the page fills in as it reads and lights up the source
   line. Code then checks every field and flags what a person must confirm, with one-tap fixes. With a key you can
   drop or paste your own letter.
2. **Tracker.** Letters you read join three authorizations already on file. Utilization is computed in code from a
   sample schedule (weekly session patterns, a few past sessions cancelled, holidays): units used vs approved per
   CPT, burn rate, days left, and flags: expires in N days, on pace to under-use X units, scheduled sessions exceed
   approved units on a date (with the unbillable units), over a weekly limit, sessions on a code with nothing approved.
   Confirming a field on a letter (e.g. picking the right end date) moves its card.
3. **Re-auth draft.** For the two authorizations expiring within 30 days: code computes the next period and the units
   to request (average delivered a week, nearest hour, × 26 weeks); the LLM writes a three-paragraph summary from the
   numbered fact list with `[Clinician: …]` placeholders; code checks every number comes from the facts, the
   placeholders are there, the ids are right, the length. A failed check sends it back once. "Mark ready" is
   simulated; nothing is sent.
4. **How I know it works.** 15 synthetic letters with ground truth for every field (`letters.mjs`), run through the
   real route by `tools/run-eval.mjs`: field-level accuracy, wrong values flagged vs unflagged (the number that must
   be 0), latency (first field and full read) and cost per letter, the failure cases and how they are handled.

## How a read works

`POST /api/demo/finni/extract/ { text }` → NDJSON stream (`extract.api.js`, `server.js`, `logic.mjs`)

- One streamed LLM call (`DEMO_LLM`); the prompt numbers the lines and asks for one compact JSON object per field /
  CPT code: value, line, the verbatim words read there, sure or not. A brace scanner emits each object the moment it
  closes, so the first field shows in about a second.
- `buildAuth()` in code: validates the assembled object against `AUTH_SCHEMA`; checks each quote is on its line and
  contains the value; converts hours to 15-minute units; finds every start / end date in the letter (ranges and
  "expires", "through", "effective" cues) and flags a field whose letter has two; flags a letter O / I among digits,
  pending or denied codes, a requested (not approved) amount, out-of-order dates, over 40 h a week. A missing end date
  on a "six months beginning" letter is offered as a computed option, never filled in.
- The same letter text is read once (cached 7 days). Three LLM calls at most per instance; 429 / 5xx retried.
- Cost: about $0.0004 a letter, $0.0002 a re-auth draft (tokens × list price).

## Modes

- **No key (preview):** the samples replay runs recorded through the real route (`examples.json`, replayed about 3×
  faster and labelled so); the re-auth replays `reauth-example.json`. The tracker and eval panels are the same in
  both modes (code and precomputed results).
- **With a key:** "Read this letter live" streams from the route (`COST.llm`, free when cached); uploads and pastes
  work; "Draft the re-authorization live" calls `/api/demo/finni/reauth/` (`COST.llm`).

## What I assumed

- Units are 15 minutes for 97151 / 97153 / 97155 / 97156; hours convert × 4.
- One authorization per letter; the approved amount is for the whole period; a weekly cap applies to scheduled
  sessions per Monday-to-Sunday week.
- "Today" for the sample practice is Dec 3, 2026. Re-auth requests cover 26 weeks from the day after the end date.
- Units to request follow actual delivery; the BCBA raises a line when the treatment plan needs more.

## What I cut

- PDFs and scanned faxes (the letters are text; a vision read would slot in before the same checks), payer portals,
  submitting anything, multiple auths per letter, concurrent-review rules per payer, units moved between codes,
  editing a value by hand (fixes are one-tap picks), persistence (the board resets on reload).
- The eval covers 15 composed letters in five formats; there is no set of real letters.

## With real data

- A gold set of real letters (faxes, portal printouts) from onboarding, and the eval in CI.
- The scheduling and billing data Finni already has, so utilization is real and runs nightly; alerts by email.
- Each person's confirmations as labels: which flags were real, per payer and format; payer-specific rules
  (re-auth lead times, required documents) attached to the payer, not the prompt.

## Env vars

`FAL_API_KEY` (LLM); `KV_REST_API_URL` / `KV_REST_API_TOKEN` for durable budgets and cache; budgets as in
`src/demos/README.md`.

## Testing

```sh
npx next dev -p 3214
node src/pages/demo/finni/tools/run-eval.mjs <key> http://localhost:3214         # eval.json + examples.json
node src/pages/demo/finni/tools/record-reauth.mjs <key> http://localhost:3214    # reauth-example.json
node src/pages/demo/finni/tools/rebuild-examples.mjs                             # re-apply checks, no LLM calls
```

Recorded 2026-12-03: 15/15 letters pass, 148/150 fields right, 2 wrong values (an O in a Medicaid ID, an I in a
reference number on fax copies), both flagged, 0 unflagged; median read 6.8 s, first field 1.2 s, $0.0004 a letter.
Latency varies with the provider: p90 23 s, one read took 82 s.

## Take-down

Delete `src/pages/demo/finni/`, `src/pages/api/demo/finni/`, `public/demo-videos/finni.mp4`, `video/films/finni/`
and the `finni` entries in `src/demos/keys.json`.

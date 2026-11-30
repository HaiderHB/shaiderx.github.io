# Float demo: Ask your CFO agent

Unofficial prototype for Float (Float Intelligence, the "CFO agent" role), on a fictional sample
company. Live at `/demo/float/?k=<key>` (unlisted, noindex).

## What is on the page

- **Ask**: a finance lead asks a question ("Why did software spend jump in October?"). The agent's
  plan and every tool call stream in on the left; the answer lands on the right as a few sentences
  whose figures are chips. Each chip opens the transactions behind it, with their sum.
- **Generated view**: the answer carries one chart or table the model picked from a short menu
  (month-over-month compare, ranked bars, a table of charges or bills), drawn by code from a real
  tool result.
- **Checks on the answer**: how many figures were cited, whether the model typed any number itself,
  a scope check (the question names a category no tool call filtered by), the view and the action.
- **Action with approval**: when it helps, the agent proposes one action (a monthly limit on a card,
  or receipt reminders to cardholders). The server rebuilds it from its typed payload, the page shows
  the diff and a preview (what the limit would have declined in October, the message each cardholder
  gets), and nothing runs until Approve.
- **Audit log**: who, what, when and the exact tool call with its idempotency key. "Send the approval
  again" shows a retry being replayed, not applied twice.
- **How I know it works**: 15 questions with gold answers computed in code, pass rate, median
  latency, cost per question, one failure case and one handled hard case.
- **The sample ledger**: budgets, bills and all 280 transactions.

## How a run works

1. `POST /api/demo/float/ask/` (`demoApi`, about 3 cost units, free when the same question was
   already run) streams NDJSON events.
2. The LLM gets the question and nine tools (`write_plan`, `query_transactions`, `group_by`,
   `compare_periods`, `find_missing_receipts`, `budget_status`, `list_cards`, `list_bills`, and
   `answer`), with function calling. It usually plans and calls its data tools in one turn, then
   answers: 2-4 turns, at most 6.
3. Code runs each tool over the ledger (`tools.js`): arguments are checked (months, teams,
   categories; a vendor name that matches two vendors is refused; a category or month in the wrong
   field gets a pointed error), and each result returns facts with ids (`F5 = $360 (Framer, October)`).
4. The `answer` call cites figures as `[F#]` only. `agent.js` drops unknown ids, flags typed numbers,
   checks the view against the step it names, sends an empty answer back once, and rebuilds the
   proposed action in code (`checkAction`). A card limit the model does not name is set by code to
   the card's usual monthly spend.
5. `POST /api/demo/float/action/` (free, needs the key) applies an approved action once: the key is
   the action type plus a hash of the canonical payload, claimed with `setJSONIfAbsent`; approvals,
   changes and replays go to an append-only audit list per tab session (`pushJSON`).

LLM calls go through the shared OpenAI-compatible router, at most three in flight per instance,
retried with backoff on rate limits and upstream errors.

## Modes

- **No key (preview)**: the three presets replay runs recorded through the live route on
  2026-11-30 (`examples.js`, labelled "Example run"). Approve, reject and retry run the same
  `ledger.js` code in the browser, labelled as preview.
- **With a key**: any other question runs live; a repeated question replays the stored run
  ("Replayed from a stored live run"). Approvals go to the server.

## Evals

`evals.js` holds the 15 questions and the grader. Gold answers are computed from the ledger with
plain filters, not through the agent's tools. A case passes when the answer cites a fact equal to
each gold figure (the change may be in dollars or percent), names what it must name, types no
number of its own, and asks for clarification exactly when the vendor name is ambiguous.
`evalResults.js` is one recorded pass through the live route on 2026-11-30 on the final code: 15 of
15, median 11.5 s, about $0.0026 a question (token counts at list price). The first pass the same day
was 14 of 15: for "How much did Priya Nair spend on meals in September?" the model left out the month
and category filters and reported all her spend. That led to two code fixes: a scope check that sends
the answer back once when the question names a category no tool call filtered by, and moving a
category or month the model wrote under the wrong key. The page shows that failure, and one thing the
grader still misses (it checks figures and names, not every claim: in this pass q14 puts Spline on
the wrong card).

## Assumptions

- Northwind Studio, its people, cards, vendors, budgets and bills are made up. Some merchant names
  are real SaaS and Canadian businesses, used as plain merchant names on fictional charges.
- HST is the 13% Ontario share of the charge for vendors registered for GST/HST, zero for small
  foreign vendors. Input tax credits need a receipt (hence "HST at risk").
- "Today" is Nov 3, 2026: October has just closed.

## Cut

- No real card controls, no messages actually sent: the applied change is simulated and labelled.
- No memory across questions beyond the clarifying follow-up, no streaming of the answer's words
  (the answer arrives whole, as one tool call), no auth or roles on approvals (the approver is the
  finance lead).
- The grader checks figures and names, not every prose claim (which card, which month).

## With real data

Swap `data.js` for the ledger API (transactions, cards, budgets, bills) and keep the tools' shapes;
run each tool against the warehouse with the same argument checks. Put the approval behind the
user's role, call the real card-limit and reminder endpoints with the same idempotency key, and
write the audit list to an append-only table. Grow the eval set from real finance questions and run
it on every prompt or model change, with the failure cases as regression tests.

## Testing

`npm run build`, then `next start` and open `/demo/float/` with and without `?k=`; click each
preset, a fact chip, Approve, the retry button, and a live question with the key.

## Take-down

Delete `src/pages/demo/float/`, `src/pages/api/demo/float/`, `public/demo-videos/float.mp4`,
`video/films/float/` and the `float` entries in `src/demos/keys.json`.

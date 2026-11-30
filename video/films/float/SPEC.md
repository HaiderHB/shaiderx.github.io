# SPEC: Float launch film (kit 2, launch format)

GOAL:    A stranger at Float watches 60-75 s, sound on or off, on a laptop or a phone. After 15 s they can
         say what this is and what problem it solves; by the end they have seen ONE real task done and know
         where to try it. Text carries everything (no voice); one instrumental bed sits under it.
OUTPUT:  HyperFrames 1920x1080, 30 fps, H.264 + AAC, < 20 MB. Music: one kit bed (bright-pluck-112-long for
         60-90 s) at -20 LUFS integrated, fades 0.3 / 1.5 s. Web encode: H.264 CRF ~26, faststart.
RUN:     example. One take `flow`, recorded 2026-11-30 from a production build of demo/float (next start -p 3211) with the
         review key. The preset replays the run recorded through the live ask route on 2026-11-30 (the page and the film
         label it); the drawer, Approve (real action route, simulated card change), the retry, the audit log and the eval
         panel (precomputed eval, recorded through the live route the same day) are the real page. No live LLM calls.

## Beat table

| # | Beat | Seconds | Picture (real page footage, clip `flow`) | Text on screen | Words / needs | Result lands at / held for | Focus box | Honesty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | HOOK | 0.0-4.5 | the answer already landed, figure chips in the sentence (media 7.4) | "Ask why spend jumped. See proof." | 6 / 4.1 s | there from frame 0 | `answerText` | chip "Prototype for Float · example run" |
| 2 | WHAT IT IS | 4.5-7.5 | top of the page, blurred | "An AI agent that answers questions about company spend." + "A prototype built for Float by Haider Bokhari" | 9 / 3 s | | (statement) | |
| 3 | PROBLEM | 7.5-10.5 | the audit log, blurred | "Month-end means chasing receipts and explaining every jump." | 8 / 3 s | | (statement) | |
| 4 | HERO 1 | 10.5-17.3 | the preset "Why did software jump?" clicked (0.85 s); plan and tool calls stream | "It plans, then calls typed tools" | 6 / 4.1 s | 3.8 s / 3.0 s | `trace` | chip "Recorded run, replayed faster" |
| 4 | HERO 2 | 17.3-23.3 | the answer, figures as chips | "Every figure is computed in code" | 6 / 4.1 s | 0 / 6.0 s | `answerText` | |
| 4 | HERO 3 | 23.3-29.8 | a chip clicked: the 21 charges behind $14,175, with their sum | "Tap any number to see its charges" | 7 / 4.7 s | 1.7 s / 4.8 s | manual box, the drawer's top 560 px | |
| 4 | HERO 4 | 29.8-35.8 | the generated chart: what moved, Sep → Oct | "Mostly one annual renewal, plus new tools" | 7 / 4.7 s | 0 / 6.0 s | `view` | |
| 5 | FEATURE: approval | 35.8-42.8 | the proposed $500 limit on the Design SaaS card; Approve clicked | "Nothing changes until you approve" | 5 / 3.5 s | 2.4 s / 4.6 s | manual box, the action card's top 640 px | chip "Simulated card change" |
| 5 | FEATURE: approval | 42.8-49.3 | "Send the approval again": replayed, no second change, same key | "A retry cannot apply it twice" | 6 / 4.1 s | 1.8 s / 4.7 s | `applied` | |
| 6 | FEATURE: evals | 49.3-55.8 | pass rate, median latency and the top of the 15 questions | "15 questions, graded against answers from code" | 7 / 4.7 s | 0 / 6.5 s | manual box, left tiles + list top | chip "Precomputed eval, Nov 30" |
| 6 | FEATURE: evals | 55.8-62.3 | the failure case card | "It shows where it failed, too" | 6 / 4.1 s | 0 / 6.5 s | `failCard` | |
| 7 | PROOF | 62.3-68.3 | the top of the page, wide | "15/15 eval questions pass" · "$0.003 per question" + "An LLM plans and calls typed tools · code computes every number" | | | `hero` | numbers from the recorded eval (median $0.0026) |
| 8 | END | 68.3-73.3 | end card | "Built for Float by Haider Bokhari" / "Try it live: the link is in my message" / "haiderb.com" | | | | |

Chapters: The problem · One question · Approval · Evals. Total 73.3 s.

## Rules that are easy to break

- No title card, no logo of Float, no kicker ("STEP 3 · ..."), no stepper, no "If I join" content.
- No internal names or jargon in captions ("a decision model", not the model's name; "pinned to the exact
  words", not "anchored"). Implementation terms go in the proof beat's under-the-hood line only.
- One focal point per shot: zoom the active area so the page shows at >= 1.5x (camera zoom x stage scale) and
  spotlight it (.kit-spot). A wide view of the whole page appears only in the hook or the proof beat.
- Anything the viewer must read is large enough at phone width (check frames at 390 px) or restated in the caption.
- Real page footage only, nothing redrawn. Cut waits. Label speed changes with the rate, example runs and held frames.
- Record at 2x (capture/record.cjs: viewport 1360x765, deviceScaleFactor 2) so zooms stay sharp.

## Footage

Take `flow` (75.3 s), marks: ask click 2.85, answer landed 5.81, chip 15.27 (drawer 15.29), view pinned 21.83,
approve 31.79 (applied 31.98), retry 41.23 (replayed 41.27), audit 47.79, evals 53.80, failure card 60.81, top 67.82.
Shots and captions are generated from one table: `capture/compose.py` (footage scenes) and `capture/compose_text.py`
(statements, captions, scene hosts).

## Cold-viewer test

At 15 s a stranger has read "Ask why spend jumped. See proof." over an answer whose numbers are chips, "An AI agent that
answers questions about company spend" (a prototype for Float), and the month-end pain; then sees the agent's tool calls
stream. QA: PASS, 0 fail, 5 warnings (three manual focus boxes on tall components, H1's wait is over half the shot,
H1's click lands 0.85 s after its caption).

# SPEC: Finni Health launch film (kit 2, launch format)

GOAL:    A stranger at Finni Health watches 60-75 s, sound on or off, on a laptop or a phone. After 15 s they can
         say what this is and what problem it solves; by the end they have seen ONE real task done and know
         where to try it. Text carries everything (no voice); one instrumental bed sits under it.
OUTPUT:  HyperFrames 1920x1080, 30 fps, H.264 + AAC, < 20 MB. Music: one kit bed (bright-pluck-112-long for
         60-90 s) at -20 LUFS integrated, fades 0.3 / 1.5 s. Web encode: H.264 CRF ~26, faststart.
RUN:     example. One take `flow`, recorded 2026-12-03 from a production build of demo/finni (next start -p 3160) with no
         key (preview mode): the letter read replays a run recorded through the real extract route on 2026-12-03 (the page
         replays it 2x faster and says so); the re-auth draft replays a run recorded through the real reauth route the same
         day. Confirming a field, the tracker and the eval panel are the real page (code and precomputed results). No live
         LLM calls while recording.

## Beat table

| # | Beat | Seconds | Picture (real page footage, clip `flow`) | Text on screen | Words / needs | Result lands at / held for | Focus box | Honesty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | HOOK | 0.0-4.4 | the typed record just read, the end date flagged with two choices (media 13.0) | "Finni Health: prior auths without spreadsheets" | 6 / 4.1 s | there from frame 0 | `hookZone` | chip "Prototype · example run" |
| 2 | WHAT IT IS | 4.4-7.4 | top of the page, blurred | "Drop in a payer letter. Get a tracked authorization." + "A prototype built for Finni Health by Haider Bokhari" | 9 / 3 s | | (statement) | |
| 3 | PROBLEM | 7.4-10.4 | the sample letter before it is read, blurred | "One practice: 55 hours a month tracking prior auths." | 9 / 3 s | | (statement) | the Silna case study figure the page cites |
| 4 | HERO 1 | 10.4-17.4 | Replay pressed (0.22 s); the six fields stream in, each with its line chip | "Each field cites its line in the letter" | 7 / 4.7 s | 4.07 s / 2.93 s | `fieldsZone` | chip "Recorded run, replayed 2x faster" |
| 4 | HERO 2 | 17.4-22.2 | letter lines 8-26: line 15 and line 25 give different end dates | "The letter gives two different end dates" | 7 / 4.7 s | 0 / 4.8 s | `linesZone` | |
| 4 | HERO 3 | 22.2-26.3 | the flagged end date with its two one-tap choices | "So it asks instead of guessing" | 6 / 4.1 s | 0 / 4.1 s | `flagZone` | |
| 4 | HERO 4 | 26.3-31.1 | "Use 04/05/2027" tapped: the field is confirmed | "One tap, and the record is confirmed" | 7 / 4.7 s | 1.2 s / 3.6 s | `flagZone` | |
| 5 | FEATURE: tracker | 31.1-36.2 | Jordan Ellis's card: scheduled sessions past approved units, over the weekly limit | "It flags sessions the payer won't pay" | 7 / 4.7 s | 0 / 5.1 s | `authEllis` | chip "Sample schedule, computed in code" |
| 5 | FEATURE: tracker | 36.2-41.4 | Mia Delgado's card: expiring in 28 days, units on pace to go unused | "And approved units about to go unused" | 7 / 4.7 s | 0 / 5.2 s | `authDelgado` | |
| 6 | FEATURE: re-auth | 41.4-48.4 | "Draft the re-authorization" pressed (0.29 s); the request with [Clinician: ...] placeholders | "Expiring soon? The re-auth is drafted for review" | 8 / 5.3 s | 1.65 s / 5.35 s | `draftZone` | chip "Example run · nothing is sent" |
| 6 | FEATURE: re-auth | 48.4-53.1 | the code checks under the draft, all Pass | "Code checks every number in it" | 6 / 4.1 s | 0 / 4.7 s | `checks` | |
| 7 | PROOF | 53.1-59.1 | the eval tiles, wide | "148/150 fields read right" · "0 wrong values unflagged" + "An LLM reads · code checks every field and runs the tracker" | | | `evalstats` | numbers from eval.json (recorded 2026-12-03, 15 letters) |
| 8 | END | 59.1-64.1 | end card | "Built for Finni Health by Haider Bokhari" / "Try it live: the link is in my message" / "haiderb.com" | | | | |

Chapters: The problem · Letter to record · Tracker · Re-auth. Total 64.1 s.

## Rules that are easy to break

- No title card, no logo of Finni Health, no kicker ("STEP 3 · ..."), no stepper, no "If I join" content.
- No internal names or jargon in captions ("a decision model", not the model's name; "pinned to the exact
  words", not "anchored"). Implementation terms go in the proof beat's under-the-hood line only.
- One focal point per shot: zoom the active area so the page shows at >= 1.5x (camera zoom x stage scale) and
  spotlight it (.kit-spot). A wide view of the whole page appears only in the hook or the proof beat.
- Anything the viewer must read is large enough at phone width (check frames at 390 px) or restated in the caption.
- Real page footage only, nothing redrawn. Cut waits. Label speed changes with the rate, example runs and held frames.
- Record at 2x (capture/record.cjs: viewport 1360x765, deviceScaleFactor 2) so zooms stay sharp.

## Footage

Take `flow` (66.2 s), marks: top 0.0, grid 5.16, replay click 8.12, read done (end date flagged) 11.97, confirm 22.53,
tracker 27.40, delgado 33.34, to-reauth 41.42, reauth 43.57, draft click 46.59, drafted 47.95, checks 54.09, evals 59.98.

## Cold-viewer test

At 15 s a stranger has read "Finni Health: prior auths without spreadsheets" over a typed record with a flagged end date
(chip: prototype, example run), "Drop in a payer letter. Get a tracked authorization." (a prototype by Haider
Bokhari), and the 55-hours-a-month pain; then sees the fields stream in, each citing its line.

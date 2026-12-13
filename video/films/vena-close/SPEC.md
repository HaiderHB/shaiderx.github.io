# SPEC: Vena Solutions launch film (kit 2.1, launch format)

GOAL:    A stranger at Vena Solutions watches 60 s, sound on or off, on a laptop or a phone. After 15 s they can say
         what this is (an agent that explains variances and drafts cited commentary) and the pain (tracing numbers,
         hand-written commentary); by the end they have seen ONE real close, approve, audit, plus the write gate and
         the figure check, and know where to try it. Text carries everything (no voice); one instrumental bed.
OUTPUT:  HyperFrames 1920x1080, 30 fps, H.264 + AAC. Music: bright-pluck-112-long at -20 LUFS, fades 0.3 / 1.5 s.
         Web encode: public/demo-videos/vena-close.mp4 (H.264, -preset veryfast).
RUN:     example. One take `flow`, recorded 2026-12-13 from a production build of demo/vena-close (next start -p 3160)
         with no key (preview mode): "Run March close" replays a close recorded through the real close route on
         2026-12-13 (the page replays it 3x faster and says so); the Q1 question replays a run recorded through the
         real ask route the same day. Approve, the commentary grid, the audit log and the eval panel are the real page
         (code and precomputed results). No live LLM calls while recording.

## Beat table

| # | Beat | Seconds | Picture (real page footage, clip `flow`) | Text on screen | Words / needs | Result lands at / held for | Focus box | Honesty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | HOOK | 0.0-4.8 | Facilities card: GL lines (NW-2291, NW-2318) and the cited draft waiting on Approve | "Vena month-end commentary, drafted and cited" | 6 / 4.1 s | there from frame 0 | `hookZone` | chip "Prototype · recorded run" |
| 2 | WHAT IT IS | 4.8-7.8 | top of the page, blurred | "An agent that explains variances and drafts cited commentary." + "A prototype built for Vena Solutions by Haider Bokhari" | 9 / 3 s | | (statement) | |
| 3 | PROBLEM | 7.8-10.8 | the empty close before the run, blurred | "Tracing a number takes digging. Commentary is typed by hand." | 10 / 3 s | | (statement) | from public reviews, as the page says |
| 4 | HERO 1 | 10.8-17.8 | Run March close pressed (1.25 s); Facilities +$84,200 appears with its GL lines | "Each variance traced to the invoice behind it" | 8 / 5.3 s | 2.6 s / 4.4 s | `facTrace` | chip "Recorded run, replayed 3x faster" |
| 4 | HERO 2 | 17.8-23.5 | the cited draft, Approve / Reject | "A cited draft waits for your approval" | 7 / 4.7 s | 0 / 5.7 s | `facDraft` | |
| 4 | HERO 3 | 23.5-28.2 | Approve and write pressed (1.1 s): "Approved · written" | "You approve, then it is written" | 6 / 4.1 s | 1.15 s / 3.55 s | `facDraft` | |
| 4 | HERO 4 | 28.2-32.8 | the audit entry: Maya Chen, old → new, the tool call and citations | "The audit log records every write" | 6 / 4.1 s | 0 / 4.6 s | `auditLast` | |
| 5 | FEATURE: write gate | 32.8-37.7 | R&D draft: "Write blocked by the permission check" | "Outside your scope? Code blocks the write" | 7 / 4.7 s | 0 / 4.9 s | `blocked` | |
| 5 | FEATURE: write gate | 37.7-42.7 | DOC:summit#3 flagged: the vendor note's instruction, ignored | "Hidden instructions in a vendor note: ignored" | 7 / 4.7 s | 0 / 5.0 s | `injZone` | |
| 6 | FEATURE: figure check | 42.7-48.3 | the Q1 answer with "3%" struck out as BLOCKED and the check under it | "A number no tool returned gets blocked" | 7 / 4.7 s | 0 / 5.6 s | `answerZone` | chip "Recorded run" |
| 7 | PROOF | 48.3-54.5 | the eval tiles, wide | "17/18 eval cases pass" · "$0.0017 per close run" + "An LLM drafts · code ranks, traces, checks every figure and gates writes" | | | `evalstats` | numbers from eval.json (recorded 2026-12-13) |
| 8 | END | 54.5-60.2 | end card | "Built for Vena Solutions by Haider Bokhari" / "Try it live: the link is in my message" / "haiderb.com" | | | | |

Chapters: The problem · March close · Write gate · Figure check. Total 60.2 s.

## Footage

Take `flow` (71.9 s), marks: top 0.02, ready 4.61, run 9.60, ranked 10.44, drafted 13.88, done 14.89, draft 17.72,
approve 24.58, audit 29.25, auditlast 31.21, blocked 36.91, injection 42.97, ask 49.10, askclick 52.11, answered 57.11,
answer 59.07, evals 65.70, end 71.91. Media times in compositions/ are set from these marks.

## Cold-viewer test

At 15 s a stranger has read "Vena month-end commentary, drafted and cited" over a variance traced to invoice NW-2291
with a draft waiting on Approve (chip: prototype, recorded run), "An agent that explains variances and drafts cited
commentary" (a prototype by Haider Bokhari), the digging / typed-by-hand pain, and sees the close run and the
Facilities variance land with its GL lines.

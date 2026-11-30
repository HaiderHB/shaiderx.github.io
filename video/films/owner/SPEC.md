# SPEC: Owner launch film (kit 2.1, launch format)

GOAL:    Someone at Owner.com watches about 65 s, sound on or off. In the first 3 s they see "Prototype for
         Owner" and the problem ("Menu setup in seconds, not days"). By 10.4 s they can say what it is (a paper
         menu photo becomes a live ordering page) and the pain (menu setup takes days and mistakes reach
         customers). Then ONE task: photo → ordering page → one-tap confirm of the flagged price → a sized item in
         the cart; the win-back campaign; the eval and its failure case; proof; one action.
OUTPUT:  HyperFrames 1920x1080, 30 fps. Web encode (H.264 CRF 26, faststart, AAC) at public/demo-videos/owner.mp4.
         Music: kit bed bright-pluck-112-long, -20 LUFS, fades 0.3 / 1.5 s. No voice.
LOOK:    kit 2.1 launch format, accent coral (the demo page's accent). Captions 68 px, one line; four chapter
         labels over a thin progress bar.
RUN:     example (data-kit-run="example"). Captured from a production build of the worktree (next start -p 3212)
         with no key, so the page is in preview mode: the menu read (Nonna Rosa's) and the campaign draft were
         recorded through the real routes on 2026-11-30 and replay with a 1.5 s / 1.3 s wait (the live read took
         3.3 s, the live draft 12 s). Confirming, the cart, Schedule (simulated) and the eval table are page
         state. No model calls during capture. Labels: "Example run", "Example run, replayed faster", "Example
         run, fictional orders", "Simulated: nothing is sent", "Precomputed eval, Nov 30".

## Beat table (as built)

Clip `flow` (one take, 70.6 s). Reading time = max(2.5, 0.5 + 0.6 x words). "Lands" = seconds from the shot's
start when its result is fully on screen; "held" = how long it then stays (needs max(2.5, 0.5 + 0.3 x read words)).
Page shown at = camera zoom x 1.41.

| # | Beat | Film s | Picture (media s) | Caption | Words / needs | Lands / held (needs) | Focus, shown at | Honesty |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | HOOK | 0.0-4.4 | The ordering page just built from the menu photo + the review card with two fields to confirm (10.9-15.3) | "Menu setup in seconds, not days" | 6 / 4.1 | 0 / 4.4 | `hookZone` (phone top + review card), 1.55x | chips "Prototype for Owner", "Example run" |
| 2 | WHAT | 4.4-7.4 | Top of the page, blurred (0.3-3.3) | "Photograph a paper menu. Get a live ordering page." + "A prototype built for Owner by Haider Bokhari" | 9 / 3 s | text screen | statement | |
| 3 | PROBLEM | 7.4-10.4 | The paper menu photo, blurred (5.3-8.3) | "Menu setup takes days, and mistakes reach customers." | 8 / 3 s | text screen | statement, cam on the photo | evidence: Capterra/G2 reviews (slow online-ordering setup, menus fixed after launch) |
| 4 | HERO 1 | 10.4-15.1 | Nonna Rosa's menu photo; Replay the example pressed at 1.49 s; the photo scans (6.62-11.32) | "Owners already have this: a paper menu" | 7 / 4.7 | 0 / 4.7 (2.5) | `photoZone`, 1.7x | chip "Example run, replayed faster" |
| 4 | HERO 2 | 15.1-20.3 | The ordering page builds: header, categories, dishes with prices (10.23-15.43) | "Seconds later, customers can order from it" | 7 / 4.7 | 1.4 / 3.8 (3.5) | `phoneZone`, 1.5x | |
| 4 | HERO 3 | 20.3-25.9 | Review card: Linguine (market price), Veal Saltimbocca "read as $32.00"; Confirm $32.00 at 1.69 s; the row turns green (15.03-20.63) | "It asks only what it wasn't sure of" | 8 / 5.3 | 1.9 / 3.7 (3.5) | `fixes`, 2.7x | |
| 4 | HERO 4 | 25.9-31.5 | Margherita's size sheet open with 16" chosen; Add · $22.00 at 2.35 s; the cart bar "1 item · View cart · $22.00" (23.87-29.47) | "Sizes and add-ons came from the photo too" | 8 / 5.3 | 2.5 / 3.1 (2.5) | `cartZone`, 1.5x | |
| 5 | FEATURE 2a | 31.5-38.5 | Win-back agent card; Draft this campaign (example) at 1.37 s; plan steps and the offer probabilities ($5 off their usual 59%) (32.44-39.44) | "It picks the offer most likely to work" | 8 / 5.3 | 3.0 / 4.0 (3.8) | `agentZone`, 1.8x | chip "Example run, fictional orders" |
| 5 | FEATURE 2b | 38.5-44.2 | The text message and the approval card; Schedule at 2.1 s: "Scheduled (simulated): nothing was sent" (41.98-47.68) | "It drafts the text; nothing sends unapproved" | 7 / 4.7 | 2.2 / 3.5 (3.5) | `sms` + `approval`, 1.8x | chip "Simulated: nothing is sent" |
| 6 | FEATURE 3a | 44.2-48.35 | Eval tiles: Menus passed 15/15, Dishes found 175/175, Prices exact 174/175, Wrong prices that went live 0 (48.93-53.08) | "Checked on 15 menus, every price" | 6 / 4.1 | 0 / 4.15 (3.5) | `evalTop`, 2.1x | chip "Precomputed eval, Nov 30" |
| 6 | FEATURE 3b | 48.35-54.2 | Case card on Nonna Rosa's; the Olive & Thyme row clicked at 1.05 s: the failure case "Grilled Octopus: the menu says $24.00; the reader returned no price. Caught…" (58.25-64.1) | "A misread price gets flagged, never sold" | 7 / 4.7 | 1.2 / 4.65 (4.4) | `caseZone`, 1.7x | |
| 7 | PROOF | 54.2-60.5 | Top of the page, wide: title and the "0 of 175" tile (0.1-4.1, then 66.2-68.5, same view) | "15/15 menus passed · 0 wrong prices live" + "A vision model reads · code checks every price · a decision model picks offers" | | | box over title + tiles, 1.41x | numbers are the page's eval |
| 8 | END | 60.5-65.5 | End card | "Built for Owner by Haider Bokhari" / "Try it live: the link is in my message" / "haiderb.com" | | | | |

Chapters: The problem (0) · Menu to orders (10.4) · Win-back (31.5) · The test (44.2). Total 65.5 s.

## Notes

- Proof uses a manual focus box (QA warns "manual box"): the tracked `main` element is the whole page.
- Zone boxes (`hookZone`, `photoZone`, `phoneZone`, `cartZone`, `agentZone`, `caseZone`) are invisible fixed
  elements the capture script adds over part of a tall component, so a shot can frame it at >= 1.5x. They
  change nothing in the footage (opacity 0).
- No title card, no Owner logo, no voice, no "If I join" content.

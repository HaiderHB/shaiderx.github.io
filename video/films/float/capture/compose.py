# Writes the Float film's footage compositions and captions from one shot table (run from films/float:
# python capture/compose.py). Media times come from data/clips/flow.json marks (take `flow`, 2026-11-30):
# ask click 2.85, answer landed 5.81, chip 15.27 (drawer 15.29), view pinned 21.83, approve 31.79
# (applied 31.98), retry 41.23 (replayed 41.27), evals 53.80, failure card 60.81, top 67.82.
import json

HEAD = """<template>
  <!-- Float launch film (kit 2.1, launch format). {note}
       Clip `flow`, recorded 2026-11-30 at 1360x765 CSS px, 2x device pixels, from next build/start of this branch with the
       review key: the preset replays the run recorded through the live route on 2026-11-30 (labelled "Example run" on the
       page and in the film); the drawer, approval, retry, audit and eval panel are the real page. Footage plays at 1x. -->
  <style>
    #root {{ position: absolute; inset: 0; overflow: hidden; background: var(--kit-ground); }}
  </style>
  <div id="root" data-composition-id="{id}" data-width="1920" data-height="1080">
    <div id="{id}-stage" class="kit-stage" data-layout-allow-overflow>
      <div id="{id}-cam" class="kit-cam">
"""
TAIL = """      </div>
    </div>
    <script type="application/json" class="kit-shots">
{shots}
    </script>
  </div>
  <script>
    (function () {{
      const tl = gsap.timeline({{ paused: true }});
      Kit.scene.footage({{ id: "{id}", tl }});
      window.__timelines["{id}"] = tl;
    }})();
  </script>
</template>
"""

DRAWER = {"x": 1017, "y": 0, "w": 904, "h": 560}
ACTION = {"x": 827, "y": 127, "w": 1008, "h": 640}
EVALS = {"x": 85, "y": 278, "w": 1170, "h": 420}

# scene id -> (note, shots); shot = (start, dur, media, focus, window, lands, read, maxZoom, label)
SCENES = {
    "hook": ("HOOK 0-4.5 s: the answer already landed, figure chips in the sentence.", [
        (0, 4.5, 7.4, "answerText", [0, 4.5], None, None, 1.8, "the answer, every figure a chip"),
    ]),
    "hero": ("HERO 10.5-35.8 s: one question, start to finish (scene time = film time - 10.5).", [
        (0, 6.8, 2.0, "trace", [3.9, 6.8], 3.8, 8, 1.8, "H1 the preset clicked: plan and tool calls stream"),
        (6.8, 6.0, 7.0, "answerText", [6.8, 12.8], 0, 45, 1.8, "H2 the answer: figures as chips"),
        (12.8, 6.5, 13.6, DRAWER, [14.5, 19.3], 1.7, 10, 1.8, "H3 a chip opens the charges behind it"),
        (19.3, 6.0, 22.2, "view", [19.3, 25.3], 0, 15, 1.8, "H4 the generated chart: what moved"),
    ]),
    "approve": ("FEATURE 2 35.8-49.3 s: the proposed card limit, approved once; a retry replays (scene time = film time - 35.8).", [
        (0, 7.0, 29.6, ACTION, [2.4, 7.0], 2.4, 12, 1.8, "F1 Approve: applied once"),
        (7.0, 6.5, 39.5, "applied", [8.8, 13.5], 1.8, 8, 1.8, "F2 the retry: replayed, no second change"),
    ]),
    "evals": ("FEATURE 3 49.3-62.3 s: the eval panel, then the failure case (scene time = film time - 49.3).", [
        (0, 6.5, 54.3, EVALS, [0, 6.5], 0, 10, 1.8, "E1 15 questions: pass rate, latency, cost"),
        (6.5, 6.5, 61.3, "failCard", [6.5, 13.0], 0, 20, 1.8, "E2 the failure case and how it is handled"),
    ]),
    "proof": ("PROOF 62.3-68.3 s: the top of the page after the run, wide.", [
        (0, 6.0, 68.6, "hero", [0, 6.0], None, None, None, "the page after it all"),
    ]),
}


def fattr(focus):
    return json.dumps(focus).replace('"', "&quot;") if isinstance(focus, dict) else focus


for sid, (note, shots) in SCENES.items():
    out = HEAD.format(id=sid, note=note)
    beat_footage = sid not in ("hook", "proof")
    for i, (start, dur, media, focus, win, lands, read, mz, label) in enumerate(shots, 1):
        extra = f' data-kit-lands="{lands}" data-kit-read="{read}"' if beat_footage else ""
        out += f'        <video id="{sid}-v{i}" class="clip kit-footage" src="assets/footage/flow.mp4" data-kit-clip="flow" data-start="{start}" data-duration="{dur}" data-media-start="{media}"{extra} data-track-index="0" muted playsinline></video>\n'
    if sid != "proof":
        for i, (start, dur, media, focus, win, lands, read, mz, label) in enumerate(shots, 1):
            if isinstance(focus, dict):
                continue  # a manual box (part of a tall component) has no recorded box for a spotlight
            out += f'        <div id="{sid}-spot{i}" class="clip kit-spot" data-start="{start}" data-duration="{dur}" data-kit-window="{win[0]},{win[1]}" data-kit-focus="{fattr(focus)}" data-kit-pad="10" data-track-index="2" data-layout-allow-overlap data-layout-allow-occlusion><div class="kit-spot-box"></div></div>\n'
    rows = []
    for (start, dur, media, focus, win, lands, read, mz, label) in shots:
        shot = {"t": start, "focus": focus, "cut": True, "window": win, "label": label}
        if mz:
            shot["maxZoom"] = mz
        rows.append("      " + json.dumps(shot))
    out += TAIL.format(id=sid, shots="[\n" + ",\n".join(rows) + "\n      ]")
    open(f"compositions/{sid}.html", "w", encoding="utf-8").write(out)
print("ok")

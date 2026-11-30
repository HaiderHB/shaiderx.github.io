# Writes the Float film's statement scenes, captions and the root's scene hosts (run from films/float:
# python capture/compose_text.py). Timings match the beat table in SPEC.md.
STMT = """<template>
  <!-- Float launch film (kit 2.1). {label} (3 s): one sentence over the page, blurred and dimmed. Clip `flow` at {media} s. -->
  <style>
    #root {{ position: absolute; inset: 0; overflow: hidden; background: var(--kit-ground); }}
  </style>
  <div id="root" data-composition-id="{id}" data-width="1920" data-height="1080">
    <div id="{id}-stage" class="kit-stage kit-backdrop" data-layout-allow-overflow>
      <div id="{id}-cam" class="kit-cam">
        <video id="{id}-v" class="clip kit-footage" src="assets/footage/flow.mp4" data-kit-clip="flow" data-start="0" data-duration="3" data-media-start="{media}" data-track-index="0" muted playsinline></video>
      </div>
    </div>
    <div id="{id}-scrim" class="clip kit-scrim" data-start="0" data-duration="3" data-track-index="1" data-layout-ignore></div>
    <div id="{id}-text" class="clip kit-statement" data-start="0" data-duration="3" data-track-index="2">
      <div class="kit-statement-text">{text}</div>{sub}
    </div>
  </div>
  <script>
    (function () {{
      const tl = gsap.timeline({{ paused: true }});
      Kit.launch.statement({{ id: "{id}", tl }});
      window.__timelines["{id}"] = tl;
    }})();
  </script>
</template>
"""

open("compositions/what.html", "w", encoding="utf-8").write(
    STMT.format(id="what", label="WHAT IT IS 4.5-7.5 s", media=69.0, text="An AI agent that answers questions about *company spend*.",
                sub='\n      <div class="kit-statement-sub">A prototype built for Float by Haider Bokhari</div>'))
open("compositions/problem.html", "w", encoding="utf-8").write(
    STMT.format(id="problem", label="PROBLEM 7.5-10.5 s", media=48.5, text="Month-end means chasing receipts and explaining every *jump*.", sub=""))

CUES = [
    # id, start, dur, head, chip
    ("h1", 10.5, 6.8, "It plans, then calls *typed tools*", "Recorded run, replayed faster"),
    ("h2", 17.3, 6.0, "Every figure is computed in *code*", None),
    ("h3", 23.3, 6.5, "Tap any number to see its *charges*", None),
    ("h4", 29.8, 6.0, "Mostly one annual renewal, plus *new tools*", None),
    ("f1", 35.8, 7.0, "Nothing changes until you *approve*", "Simulated card change"),
    ("f2", 42.8, 6.5, "A retry cannot apply it *twice*", None),
    ("e1", 49.3, 6.5, "15 questions, graded against answers from *code*", "Precomputed eval, Nov 30"),
    ("e2", 55.8, 6.5, "It shows where it *failed*, too", None),
]

cues = ""
for cid, start, dur, head, chip in CUES:
    tags = f'\n      <div class="kit-cap-tags"><span class="kit-chip">{chip}</span></div>' if chip else ""
    cues += f'    <div id="cap-{cid}" class="clip kit-cap kit-cap3" data-start="{start}" data-duration="{dur}" data-track-index="1">\n      <div class="kit-cap-head">{head}</div>{tags}\n    </div>\n'

CAPS = """<template>
  <!-- Float launch film: every line of text except the two statements and the end card. Captions-local time = film
       time. One cue at a time, one line, <= 8 words, on screen >= max(2.5, 0.5 + 0.6 x words) s and <= 7 s; each cue
       starts on the cut of its shot. Labels sit under the headline. -->
  <style>
    #root { position: absolute; inset: 0; pointer-events: none; }
  </style>
  <div id="root" data-composition-id="captions" data-width="1920" data-height="1080">
    <div id="cap-band-hook" class="clip" data-start="0" data-duration="4.5" data-track-index="0" data-layout-ignore><div class="kit-band kit-band2"></div></div>
    <div id="cap-band" class="clip" data-start="10.5" data-duration="57.8" data-track-index="0" data-layout-ignore><div class="kit-band kit-band2"></div></div>
    <div id="cap-chapters" class="clip kit-chapters" data-start="0" data-duration="68.3" data-track-index="2"
      data-kit-chapters="The problem:0|One question:10.5|Approval:35.8|Evals:49.3" data-layout-ignore></div>

    <div id="cap-hook" class="clip kit-cap kit-cap3 kit-hook" data-start="0" data-duration="4.5" data-track-index="1">
      <div class="kit-cap-head">Ask why spend *jumped*. See proof.</div>
      <div class="kit-cap-tags"><span class="kit-chip">Prototype for Float · example run</span></div>
    </div>

CUES
    <div id="cap-proof" class="clip kit-cap kit-cap3 kit-proof" data-start="62.3" data-duration="6" data-track-index="1">
      <div class="kit-stats">
        <span class="kit-stat"><span class="kit-stat-n">15/15</span><span class="kit-stat-l">eval questions pass</span></span>
        <span class="kit-stat"><span class="kit-stat-n">$0.003</span><span class="kit-stat-l">per question</span></span>
      </div>
      <div class="kit-hood">An LLM plans and calls typed tools · code computes every number</div>
    </div>
  </div>
  <script>
    (function () {
      const tl = gsap.timeline({ paused: true });
      Kit.captions.animate(tl, "captions");
      window.__timelines["captions"] = tl;
    })();
  </script>
</template>
""".replace("CUES\n", cues)
open("compositions/captions.html", "w", encoding="utf-8").write(CAPS)

s = open("index.html", encoding="utf-8").read()
a = s.index('      <div id="hook"')
b = s.index("      <!-- the instrumental bed")
HOSTS = [
    ("hook", "footage", "hook", 0, 4.5),
    ("what", "statement", "what", 4.5, 3),
    ("problem", "statement", "problem", 7.5, 3),
    ("hero", "footage", "hero", 10.5, 25.3),
    ("approve", "footage", "feature", 35.8, 13.5),
    ("evals", "footage", "feature", 49.3, 13),
    ("proof", "footage", "proof", 62.3, 6),
]
out = ""
for z, (i, role, beat, st, d) in enumerate(HOSTS, 1):
    out += (f'      <div id="{i}" data-composition-id="{i}" data-composition-src="compositions/{i}.html" data-kit-role="{role}" data-kit-beat="{beat}"\n'
            f'        data-start="{st}" data-duration="{d}" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080" style="z-index: {z}"></div>\n\n')
out += """      <div id="launchend" data-composition-id="launchend" data-composition-src="kit/blocks/launch-end.html" data-kit-role="end-card" data-kit-beat="end"
        data-variable-values='{"built": "Built for *Float* by Haider Bokhari", "action": "Try it live: the link is in my message", "url": "haiderb.com"}'
        data-start="68.3" data-duration="5" data-track-index="1" data-track-kind="graphics" data-width="1920" data-height="1080" style="z-index: 8"></div>

      <div id="captions" data-composition-id="captions" data-composition-src="compositions/captions.html" data-kit-role="captions"
        data-start="0" data-duration="68.3" data-track-index="2" data-track-kind="captions" data-width="1920" data-height="1080" style="z-index: 20"></div>

"""
s = s[:a] + out + s[b:]
s = s.replace('data-kit-accent="iris" data-kit-run="example" data-start="0" data-duration="60.2"',
              'data-kit-accent="cobalt" data-kit-run="example" data-kit-jargon="Jev,DeepSeek,fal,Upstash,Gemini,Fish Audio" data-start="0" data-duration="73.3"')
open("index.html", "w", encoding="utf-8").write(s)
print("ok")

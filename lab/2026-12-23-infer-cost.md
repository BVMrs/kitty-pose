# infer-cost: where the per-frame inference time goes, and what `numHands: 2` costs

## Question
`frame-cost` showed the app's own JS is ~15 µs per frame and left inference unmeasured. Each tick of `app.js` `loop()`
runs the face model and then the hand model, synchronously. How is that time split, and is there a cheap scheduling change?

## Method
- `lab/infer-cost/run.mjs` + `page.html`: headless Chromium 149, the vendored tasks-vision 0.10.14 wasm and models,
  VIDEO mode, **CPU delegate**, not cross-origin isolated (single thread), 720x960 canvas moving a few px per frame.
- 8 base images of one person with one hand (HaGRID v1 384p: palm, one, like). From each, three frames: hand painted
  over (0), original (1), a mirrored copy of the hand pasted elsewhere (2). The face is the same in all three.
- 6 rounds x 8 scenes x 9 (hand count x model) configs, 4 warm-up + 6 timed frames each; configs interleaved inside
  each scene and reversed every other round. 2,592 timed calls (`rows.json`, `output.txt`).
- **The box was loaded (load average 6-23 on 3 cores).** Absolute ms mean nothing for a phone. Use the paired ratios.
- `sim.mjs R2 R1`: the real `createChooser()` under three policies, tick length = detect cost rounded up to whole
  30 fps frames, over a range of assumed face-model speeds (`sim-output.txt`).

    node lab/infer-cost/fetch-images.mjs IMGDIR
    CHROMIUM=... node lab/infer-cost/run.mjs IMGDIR lab/infer-cost/rows.json 6 8
    node lab/infer-cost/summarize.mjs lab/infer-cost/rows.json
    node lab/infer-cost/sim.mjs 1.72 1.19

## Results

Median ms per call on the loaded box:

| hands in frame | face | hand, numHands=1 | hand, numHands=2 (app) |
|---|---|---|---|
| 0 | 95 | 119 | 130 |
| 1 | 91 | 108 | 155 |
| 2 | 93 | 106 (finds only 1) | 144 |

Paired ratios (median over round x scene; in brackets the range of per-scene medians):
- One hand in frame: numHands 2 costs **1.45x** numHands 1 (1.13-1.57). Hand model = **1.72x** the face model
  (1.45-1.94), so about 63 % of detect time in the usual posing state is the hand model.
- No hand: numHands makes no difference (1.05x); hand model 1.38x face.
- Two hands: 1.35x, but the two settings do different work (1 vs 2 hands tracked).

Why: in stream mode MediaPipe skips the palm detector only when the previous frame tracked at least `num_hands` hands
([hand_landmarker_graph.cc, v0.10.14](https://github.com/google-ai-edge/mediapipe/blob/v0.10.14/mediapipe/tasks/cc/vision/hand_landmarker/hand_landmarker_graph.cc),
`CollectionHasMinSizeCalculator` + `DisallowIf`). With `numHands: 2` and one hand up, the detector runs on **every
frame** looking for a second one. The measurement agrees with the source. It is needed only for the two-hand memes.

Simulated pose-to-meme latency, median ms (R2 = 1.72, R1 = 1.19; hand pose unless noted):

| assumed face model ms | today | hand model every 2nd tick | numHands 1 |
|---|---|---|---|
| 8 | 272 | 275 (face 265) | 268 |
| 15 | 341 | 339 (face 305) | 283 |
| 30 | 439 | 341 | 366 |
| 60 | 580 | 482 (face 408) | 475 |
| 120 | 828 | 623 | 646 |

- If both models fit in one camera frame (first row), neither change affects latency; they only save work: mean detect
  time per tick drops ~32 % (every 2nd tick) or ~19 % (numHands 1). That is heat and battery, not responsiveness.
- On a slower device, running the hand model every 2nd tick (reusing the last hand features in between) cuts
  40-200 ms of latency and keeps every meme. `numHands: 1` saves less time on average and removes wizard and yippee.

## Limits
- **CPU only.** The app tries the GPU delegate first, and detector/landmark/face ratios on an iPhone GPU may differ a
  lot. No absolute phone timing exists in this repo, so which row of the table applies is unknown.
- Hand-every-2nd-tick was simulated with perfect models. Whether the tracker keeps a *moving* hand when fed half the
  frames (and so does not fall back to the detector more often) was not tested.
- 8 scenes, one person per scene, a pasted mirrored hand as the second hand. One scene still "found" a hand after
  painting it over (mean 0.12 in the 0-hand row), and numHands 2 reported a second hand in one one-hand scene (1.13).
- The power saving is inferred from compute time; not measured.

## Sources
MediaPipe graph source (link above); HaGRID (arXiv:2206.08219, CC BY-SA 4.0) via the cj-mills 384p sample on Hugging Face.

## What the planner should do next
1. **Change nothing yet.** First get one number from the owner's iPhone: the fps shown with "show detection scores" on,
   with no hand and with one hand up. ~30 fps means there is nothing to gain in responsiveness. Note that the readout
   includes score-panel rendering, so it is a lower bound on normal fps.
2. If it is well under 30, or the phone runs hot: try "hand model every 2nd tick" (a few lines in `loop()`), and check a
   waved hand for lost tracking before merging.
3. Keep `numHands: 2`; dropping it costs two memes for a smaller gain.

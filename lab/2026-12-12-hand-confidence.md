# hand-confidence: would lowering the hand model's confidence thresholds fix the 10-18 % "no hand found"?

## Question
`model-in-loop` found the app's hand model reports no hand in 10-18 % of HaGRID photos. `app.js` builds `HandLandmarker` with only
`numHands: 2`, so `minHandDetectionConfidence` and `minHandPresenceConfidence` are MediaPipe's defaults (0.5). Is that the cause, and is a
looser setting a cheap win?

## Method
`lab/hand-confidence/` (reuses the `model-in-loop` harness; `page.html` builds one landmarker per setting, `run.mjs` drives headless
Chromium 149, CPU delegate, tasks-vision 0.10.14, same float16 model). Same 660 images as `model-in-loop` (60 per class, 384p HaGRID v1 sample, re-fetched with
`model-in-loop/fetch-images.mjs`, git-ignored), IMAGE mode. Detection and presence confidence set together to 0.5 / 0.3 / 0.15 / 0.05, then the real
`handFeatures` at true image aspect, first firing gesture. Negatives: the 16 cat JPEGs in `assets/` (the only hand-free images at hand; weak, paws included).
One run. `summarize.mjs` -> `output.txt`, rows in `rows.json`. n=60 per class: +-12 pt per cell, so only moves over ~10 pt mean anything per class.

## Results
| setting | hand found (660) | cat photos with a "hand" (of 16) | images with 2 hands | distinct classes firing (n=300) | recall of all: like / call / fist / one / palm / stop |
|---|---|---|---|---|---|
| 0.5 (app today) | 89 % | 1 | 93 | 13 % | 75 / 55 / 87 / 80 / 77 / 13 |
| 0.3 | 91 % | 2 | 104 | 14 % | 80 / 52 / 88 / 80 / 75 / 13 |
| 0.15 | 93 % | 3 | 120 | 15 % | 78 / 50 / 90 / 82 / 75 / 15 |
| 0.05 | 94 % | 6 | 163 | 19 % | 78 / 55 / 95 / 83 / 75 / 15 |

- The 0.5 row reproduces `model-in-loop` exactly (same per-class numbers), so the harness is sound.
- Lowering the thresholds all the way to 0.05 finds only +5 pt more hands (89 -> 94 %), and ~6 % of images still have none. So the default
  confidence is **not** the main cause of the misses; the model genuinely cannot see those hands at 384p (small, blurred or cropped).
- The extra "hands" are mostly junk: spurious second hands rise 93 -> 163 (these feed `handFeatures`' OR over hands, see `mixed-hands`/`duplicate-hand`),
  cat-photo false hands 1 -> 6 of 16, distinct-class false firing 13 -> 19 %.
- Gesture recall is flat within noise (calls 50-55, palm 75-77, thumbsUp 75-80). Fist 87 -> 95 is the only move beyond a few points and sits at the edge of the interval.

## Caveats
- Images are static 384p; the live app is VIDEO mode, where tracking reuses the previous frame's hand (minTrackingConfidence) and finds hands the
  detector alone would miss, so live miss rates are probably lower than these. This test cannot measure that.
- Presence and detection were varied together; tracking confidence not varied. Negatives are 16 cat photos, not a real hand-free camera set.

## What the planner should do next
- Leave the confidence options at default. Do not spend M3 effort here; the +5 pt is paid for with ~75 % more phantom second hands.
- If anyone wants to revisit, the useful variable is video-mode tracking (needs the fake-camera runner, `e2e-held`), not these two thresholds.

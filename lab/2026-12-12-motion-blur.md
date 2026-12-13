# motion-blur: how much linear motion blur does the app's hand model tolerate?

## Question
`degrade` tested Gaussian blur (2 px: found 89 -> 67 %) but a phone user waves, shakes or moves the hand: blur is directional and
its length depends on speed x exposure (indoors ~1/30 s). How long can the streak be before the model stops returning hands,
and does direction matter?

## Method
`lab/motion-blur/` (adapted from `lab/degrade/`; run.mjs, page.html, summarize.mjs, rows.json, output.txt). Headless Chromium 149,
CPU delegate, the **vendored** tasks-vision + float16 `hand_landmarker.task` from `vendor/` (same files the app ships), `numHands: 2`,
real `handFeatures` at true aspect. Images: 40 per class x 6 classes (like, call, fist, one, palm, stop) = 240 per condition, from
the cj-mills HaGRID 384p sample (CC BY-SA 4.0, fetched by `lab/model-in-loop/fetch-images.mjs`, git-ignored). Blur = mean of up to 17
copies shifted along a line of length L px centred on the pixel, applied to the WHOLE frame (camera shake; a moving hand on a still
background would blur only the hand). Hands are about 70-80 px wide in these 384-px images, so L=8 is roughly 10 % of hand width.
One run, n = 40 per cell (+-15 pt per class, +-6 pt on the 240 pooled).

## Results (pooled over 6 classes, n=240)
| condition | hand found | right gesture, of found | note |
|---|---|---|---|
| native | 94 % | .74 | (.80/.70/.90/.78/.88/.13 like/call/fist/one/palm/stop) |
| horizontal 8 px | 77 % | .66 | |
| horizontal 16 px | **52 %** | .56 | |
| horizontal 32 px | 15 % | .36 | |
| horizontal 64 px | 3 % | - | |
| vertical 16 px | 64 % | .56 | |
| diagonal 16 px | 53 % | .56 | |

- Motion blur is far more destructive than Gaussian: 8 px of streak (2 % of image width) costs 17 points of detection; 16 px halves it.
  Compare `degrade`: Gaussian sigma 2 px kept 67 %. A streak of 8 px has about the same cost as that blur.
- Direction: vertical 16 px (64 %) is a bit gentler than horizontal/diagonal (52-53 %) but difference is within ~1.5 se; do not rely on it.
- Even among hands the model finds, the right gesture drops (.74 -> .56 at 16 px): blurred landmarks break the fingertip/PIP ratios.
  So blur costs twice: fewer hands, and worse hands. shaka is the first casualty (.70 -> .40 at 8 px, .20 at 16 px); fist is the sturdiest (.90 -> .50).
- Practical translation (hand ~20 % of frame, 1280 px wide video, 1/30 s exposure): a hand crossing its own width in a frame time
  is ~10 % hand width = the "8 px" row. So a hand waved at ordinary speed loses the model; a held pose does not. This agrees with
  `e2e-held` (held hands give 12 detections each) and `burst-dropout` (<=100 ms bursts are absorbed): the chooser's dwell makes
  blur dropouts invisible only if a still moment follows.

## Caveats
- Whole-frame blur is a worst case for static backgrounds; real hand-only blur leaves the palm detector's context intact. Expect the real cost to be somewhat lower, not zero.
- Native found-rate here (94 %) is higher than `model-in-loop`'s 89 % (different 40/class sample); compare conditions within this run.
- Photos are JPEG at 384 px; webcam video is H.264 and its auto-exposure shortens in bright light (less blur). No webcam data was used.
- Horizontal and vertical are not equivalent for a 4:3 canvas; one run, no seeds involved (deterministic).

## What the planner should do next
1. No code change is justified from this alone: the fix for blur is a still hand, which the 220 ms dwell already waits for. But the
   M2 smoke test (fake camera) should include one "waved hand" clip so that a regression in dropout handling is visible.
2. Do not raise `numHands` or lower `minHandDetectionConfidence` for this: `hand-confidence` showed that does not recover missed hands.
3. If a README line is wanted: "hold the pose still for a moment; waving blurs the hand away".

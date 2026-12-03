# Does the M1 eval (`demo/eval-hagrid.js`) predict what the app does? No: it runs at aspect 1, the app passes `video.videoWidth / videoHeight`

## Question
`app.js:77` calls `handFeatures(..., video.videoWidth / video.videoHeight)`. `demo/eval-hagrid.js` calls `handFeatures([hand], null)`, which is aspect 1. HaGRID landmarks are normalised to each image, so at aspect 1 they are squeezed by the image shape. How far is the eval's recall from what the app, with isotropic coordinates, would score? This matters because M3 uses the eval as the regression gate.

## Method
`lab/eval-aspect/run.mjs` runs the real `handFeatures()` from `memes.js`, unchanged, on the 29,662 HaGRID v2 test hands of the 5 mapped gestures (single-label images). It scores each hand under four aspects: 1 (today's eval), fixed 0.75, fixed 0.5625, and the true EXIF-aware image aspect from the JPEG headers in `lab/exact-aspect-slices/sizes` (see exact-aspect-slices). The true aspect plays the app's role: the camera frame is the thing the landmarks are normalised to. Output: `lab/eval-aspect/output.txt`. No GPU, a few seconds.

## Results (recall %, current `memes.js`)
| aspect given to handFeatures | thumbsUp | shaka | fist | pointing | openPalm | largest gap to true |
|---|---|---|---|---|---|---|
| 1 (today's eval) | 84.9 | 53.7 | 94.5 | 98.9 | 50.3 | **12.9 pts** |
| fixed 0.75 (3:4) | 96.0 | 64.5 | 96.0 | 99.0 | 41.1 | 7.9 pts |
| fixed 0.5625 | 98.5 | 72.5 | 96.7 | 99.0 | 28.8 | 20.3 pts |
| true image aspect | 97.7 | 62.1 | 96.3 | 99.0 | 49.0 | 0 |

- By true aspect bin at aspect 1: portrait images below 0.7 give thumbsUp **16%** (n=334), 0.7–0.8 (72% of hands) gives 87%, landscape gives 98%. With the true aspect every bin is 97–98%.
- Frame-shape independence holds with the true aspect: shaka 63/53/64% and openPalm 49/54/48% across bins are the same hand shapes, not an aspect effect.
- The charter bar thumbsUp ≥ 0.85 fails at aspect 1 (.849) and passes with a wide margin (.977) once aspect is right. The `gate-sensitivity` finding that "the charter bars fail on today's code" is partly this artifact: only shaka (.62) and openPalm (.49) really fail.
- No fixed aspect works for every gesture: 3:4 fixes thumbsUp but lowers openPalm 49→41 (the palm's thumb test goes the other way).

## Consequences
- A threshold sweep or a `--check` floor on the aspect-1 numbers measures the wrong function. The sweeps in `threshold-sweep` / `hand-invariance` that tuned on squeezed coordinates would, for the thumb test, relax a threshold that only compensates for the squeeze; `iso-resweep` already redid this properly, so use its numbers, not the eval's.
- The app's behaviour per `handFeatures` is frame-shape independent only if the eval feeds it the shape the landmarks were normalised to.

## What the planner should do next
1. Make the eval app-faithful before any `--check` thresholds are agreed: pass the true image aspect. The annotations hold no image size, so either (a) store a small pinned sizes table (id → w,h, about 30k ints, from JPEG-header Range reads as in `exact-aspect-slices`; extra fetch, own checksum), or (b) as a fallback, pass 0.75 and print the gap (a 3:4 default is within 8 pts, worse on openPalm). I recommend (a).
2. Until then, label the printed table "aspect 1 (not the app)" so nobody reads thumbsUp .849 as a real shortfall.
3. Re-run `gate-sensitivity` floors on the true-aspect baseline (thumbsUp .977, shaka .621, fist .963, pointing .990, openPalm .490).
Caveat: sizes cover 29,662 mapped hands only, not the unmapped classes' false-trigger rate (see false-trigger-exact for those).

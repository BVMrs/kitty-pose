# The app says "point at the camera". Does that pose work?

## Question
The `point` ("you.") and `laugh-point` memes tell the user to point **at the camera** (`memes.js` hints). M1 measures
pointing with HaGRID `one` (index up), 99 % recall. A finger aimed at the lens is seen end-on. Is it recognised?

## The data already had this pose
HaGRIDv2's `point` class is a person pointing at the camera (checked by eye on 18 of 100 downloaded images, all so).
`demo/eval-hagrid.js:45` describes it as "index out sideways" and files it as a look-alike, so it is outside recall.
Earlier lab notes saw its numbers ("fist 0.45", "80 % pointing" in different runs) without identifying the pose.

## Method
- `lab/point-at-camera/annot.mjs`: real `handFeatures` on HaGRIDv2 test annotation landmarks, all `point` hands.
- `fetch-images.mjs` from `lab/m3-pinky` (100 v2 `point` + 100 `one` images) and from `lab/model-in-loop` (100 per
  class, v1 384p, for controls), then `run.mjs IMGDIR OUT.json`: the app's vendored hand model (CPU, IMAGE mode,
  numHands 2) in headless Chromium, v2 images at 720 px short side. `score.mjs DIR` scores them (`score.txt`).
- Prototype "3D rescue": also set pointing when the index is straight in MediaPipe's `worldLandmarks` (chord / bone
  length >= 0.8) and at least 0.025 straighter than the other three fingers, unless the hand is thumbs-up or shaka.
  Thresholds chosen on even-numbered files; the table is the odd-numbered files.

## Results
**Today the pose mostly fails, and most often shows the fist bump.**

| source | n hands/images | pointing | fist | nothing | other |
|---|---|---|---|---|---|
| annotations, true aspect (sized sample) | 460 | 22.2 % | 48.5 % | 25.0 % | 4.3 % |
| annotations, aspect assumed 3:4 | 4,583 | 23.2 % | 53.4 % | 20.2 % | 3.2 % |
| app's model, images where a hand was found | 92 of 100 | 18.5 % | 46.7 % | 21.7 % | 13.0 % (open palm) |

The image rows are per image, so a second, hanging hand counts too (that is probably the 13 % open palm).
On annotations the index reads as curled in 67 % of hands: in 2D a finger pointing at the lens is short.
Control: `one` in the same run is 98 % pointing (47/48 odd files).

**3D world landmarks help, but do not fix it** (odd files, share of images with a hand):

| class | n | today pointing / fist | with rescue pointing / fist |
|---|---|---|---|
| v2 point | 47 | 17.0 / 51.1 | **57.4** / 34.0 |
| v2 one | 48 | 97.9 / 0 | 97.9 / 0 |
| v1 fist | 42 | 0 / 97.6 | 0 / 97.6 |
| v1 like (thumbs up) | 39 | 0 / 2.6 | 7.7 / 0 |
| v1 palm | 50 | 2.0 / 2.0 | 4.0 / 2.0 |
| v1 call, four, ok, peace, rock, stop, three | 42-49 each | 0-4.1 | unchanged |

Extra pointing fires across the ten negative classes: 1.0 point on average; nearly all of it is 3 `like` images
(two were reading as open palm, one as fist). Looser thresholds under a 2-point budget reach 64 %; allowing 5-6
points only reaches 68 %. So about a third of these poses stay wrong with any threshold on this one feature.
By hand size (all 92, so including the tuning half): rescue gives 50 % small, 53 % mid, 72 % large.

## Limits
- Small image sample: 57 % is 27 of 47, roughly +-14 points. The annotation figures are the solid ones for "today".
- HaGRID subjects stand back from the camera. At selfie arm's length the hand is bigger but perspective is stronger;
  the size split hints that bigger helps, but this is not a selfie test.
- Still images, not VIDEO mode, and no face, so the meme is inferred from the hand flags. iPhone/GPU unverified.

## What the planner should do next
1. Treat this as a user-visible bug: the hint asks for a pose that works about one time in five.
2. Cheapest step: move `point` from look-alike to a pointing class in the eval (reported separately from `one`), so
   M1 shows the number and M3 is gated on it. Changing what the charter maps is the owner's call.
3. Then try the 3D rescue on a larger v2 sample and on a phone recording. If 57-70 % is not enough, change the hint
   to "point up" (99 % today) or train/borrow a classifier (`clf-ceiling`); not measured here for `point`.

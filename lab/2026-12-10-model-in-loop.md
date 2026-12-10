# model-in-loop: do the offline HaGRID landmark numbers hold when the app's own hand model reads the pixels?

## Question
Every M1/M3 number (eval-hagrid, iso-resweep, gate-*) scores `handFeatures` on landmarks stored in the HaGRIDv2 annotations. The app
instead gets landmarks from its float16 MediaPipe `hand_landmarker.task` on a camera frame. Does recall measured offline transfer?

## Method
`lab/model-in-loop/`: `fetch-images.mjs` Range-reads 60 evenly spaced images per class (11 classes, 660 images) from the public
cj-mills HaGRID 384p sample (CC BY-SA 4.0, HaGRID v1 images; a 1 GB zip, only the central directory + 660 members fetched; images are
git-ignored under `.agent-work/`, not committed). `run.mjs` + `page.html` serve the repo and run headless Chromium 149 (SwiftShader, CPU
delegate) with the exact app stack: tasks-vision 0.10.14 wasm, the same model URL, `numHands: 2`, IMAGE mode, then the real
`memes.js` `handFeatures`, first firing gesture as in eval-hagrid, at aspect 1 and at the true image aspect. `summarize.mjs` -> `output.txt`
(per-image rows in `rows.json`). One run. n = 60 per class, so a rate has a 95 % interval of about +-12 pt.

## Results (true image aspect; "of all" counts hands the model missed as misses, "of detected" does not)
| class -> gesture | model found a hand | recall of all | recall of detected | offline landmark recall (iso-resweep/no-gesture-floor, today's code) |
|---|---|---|---|---|
| like -> thumbsUp | 90 % | **.75** | .83 | .98 |
| call -> shaka | 88 % | **.55** | .62 | .62 |
| fist -> fist | 88 % | .87 | .98 | .96 |
| one -> pointing | 92 % | .80 | .87 | .99 |
| palm -> openPalm | 90 % | .77 | .85 | .79 |
| stop -> openPalm | 88 % | **.13** | .15 | .03-.10 |

- The model finds **no hand in 10-18 % of images** (82 % on rock, 88 % typical) on these 384p, full-frame photos. Offline eval skips
  such images (`skipped`), so its recall is "of detected" by construction and cannot see this loss. In the app a miss is just a frame
  with no gesture, so this is a per-frame, not per-user, loss when the hand is in view for many frames.
- Among detected hands, shaka (.62) and the thumbs-up (.83) are close to the offline numbers for shaka but 15 pt below for thumbsUp;
  pointing is 12 pt below. fist and palm agree within 2-4 pt. So the model's landmarks are not just noisier copies of the dataset's.
- The shaka patch from iso-resweep (shakaThumb .2) was not applied here; the .62 matches the unpatched offline number, a useful sanity check
  that this pipeline reproduces offline behaviour where it should.
- Look-alike/none classes: four 13 % and ok/peace/three 4-12 % fire openPalm; false firing is of the same order as offline.
- Aspect 1 vs true aspect: only thumbsUp changes (.63 -> .75), consistent with eval-aspect / image-aspect-recall.

## Caveats (why this is a probe, not a bound)
- Images are 384p downscales of v1 photos; HaGRIDv2 landmarks were made from full-resolution images. Resolution and model/version are
  confounded: I cannot say which causes the thumbsUp gap. The app's live video is 1280x720 but the hand is typically small too.
- n = 60 per class, single run, CPU delegate (the phone uses the GPU delegate; numerics may differ slightly).
- Not the same images as the v2 test split, so this is a distribution-level, not paired, comparison.

## What the planner should do next
1. Treat offline recall as an upper bound: report "model found a hand" separately from "gesture right given a hand". Add to DEMO.md that
   `eval-hagrid` measures only the second.
2. Before M3 tunes thumbsUp/pointing further offline, run a paired check: full-resolution HaGRIDv2 test images (not 384p) through this runner
   for ~200 images per class and compare with the stored landmarks image by image. The runner is ready; it needs the v2 image subset
   (fetch by Range, as the annotations are) and ~10 min CPU per 660 images. No GPU needed.
3. If the gap persists on full-res images, the M3 gate should use browser-model recall (a nightly CI job, CDN needed) instead of stored landmarks.

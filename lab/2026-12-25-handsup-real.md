# Both hands up, on real photos: how often does YIPPEE show?

## Question
"hands up above your head" is a README pose. `hands-up` tested it only with HaGRID hands placed beside a synthetic face.
With both models run on real people who have their hands up, how often does `yippee` show, and what stops it?

## Method
- Data: COCO 2017 person keypoints (train + val; annotations CC BY 4.0, photos from Flickr under mixed licences, not
  committed). Rule, no hand-picking: both eyes visible, person faces the camera, shoulders at least 60 px apart, both
  wrists above the eyes. 100 people match. Each is cropped to a 3:4 selfie-like frame around head, shoulders and wrists.
- Labelled from contact sheets before seeing model output: **16** are empty-handed, cheer-like poses. The other 84 are
  holding things, playing sport, touching hair and so on (`labels.tsv`).
- The app's vendored face and hand models (CPU, VIDEO mode, `numHands: 2`, still held 8 frames), then the real
  `faceFeatures`, `handFeatures` and `createChooser`. Runner: `lab/chin-real/run.mjs`.
- Control: the same 100 people cropped tightly to the head (`headcrop.py`).
- Rerun: download `annotations_trainval2017.zip`, then `python3 -I lab/handsup-real/select.py ANN.zip PICKS.json IMG RAW`,
  `CHROMIUM=... node lab/chin-real/run.mjs IMG rows.json`, `node lab/handsup-real/analyse.mjs rows.json`,
  `python3 -I lab/handsup-real/strata.py PICKS.json rows.json`. The whole run was repeated from a fresh download with
  the same numbers. `run.mjs` can exit 1 while removing its temporary browser profile; the rows are already written.

## Results (full output: `lab/handsup-real/output.txt`)
| step | all 100 | 16 cheer poses |
|---|---|---|
| face found | 42 | 6 |
| two hands found | 30 | 9 |
| face and two hands | 17 | 4 |
| `handsUp` set | 15 | 4 |
| **YIPPEE shown** | **4** (95 % CI about 2-10) | **2** |

- **The face is the first gate.** `handsUp` needs the forehead landmark, so no face means no YIPPEE. Face found rises
  with the distance between the eyes as a share of frame width: under 6 %: 16 % (n=42); 6-8 %: 45 % (n=24); 8-10 %: 64 %
  (n=14); 10-13 %: 66 % (n=15); 13 % or more: 100 % (n=5). On the head crop the same people give **78/100** faces
  (37 found only there, 1 only in the wider frame). So much of the loss is a face too small in the frame, not a face
  turned away or covered.
- **Hands are the second.** 0 / 1 / 2 hands found: 36 / 34 / 30 (cheer: 2 / 5 / 9).
- **The forehead line is not the problem.** With face and two hands, `handsUp` is set 15/17 (4/4). Moving the line down to
  the eyes or chin adds nothing to the app as it is.
- **List order throws away most of the rest.** 15 have `handsUp`, 4 show YIPPEE; a single-hand meme wins the tie. With
  `not(f.handsUp)` on the single-hand memes: **13/100** (cheer 4/16). This is the `priority-patch` rule, now seen on real
  photos. Lowering the line to the eyes as well gives 15/100, which is too small a gain to act on.
- Relaxing the line set `handsUp` on 0 of 132 hand-on-chin/cheek photos (first run only; those images are no longer on disk).

## Limits
- COCO is not selfies. Many crops are upscaled 1.5-4x or more from small figures, which probably lowers both detection
  rates; the 4 % is **not** what a phone user would get. The order of the losses and the tie are the findings.
- The cheer subset is 16, labelled by one person from thumbnails. Grey padding where a crop leaves the photo.
- Stills, cold start. In the app the face is usually tracked before the hands go up, and tracking may keep a face that a
  cold detector misses (`egocentric-transfer` saw this for hands). Not measured here.
- Face size on a phone is not measured. To get both raised hands in frame the user has to hold the phone further away,
  which shrinks the face.

## Sources
- https://cocodataset.org/#keypoints-2020 and https://arxiv.org/abs/1405.0312
- MediaPipe Face Landmarker: https://developers.google.com/edge/mediapipe/solutions/vision/face_landmarker

## What the planner should do next
1. Give `yippee` priority over single-hand memes (filed as a follow-up).
2. Owner phone check: do the hands-up pose at arm's length and further back, with scores shown. Note whether the face
   stays tracked and whether both hands fit. Do this before adding any no-face fallback for `handsUp`.
3. If the face drops out on a phone, try holding the last forehead position for a second or two. Not tested.

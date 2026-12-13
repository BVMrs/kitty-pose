# bystander-face: with `numFaces: 1`, which face drives the meme when two people are in frame?

Date 2026-12-12. Code and raw output: `lab/multi-face/` (`run.mjs`, `page.html`, `summarize.mjs`, `rows.json`, `output.txt`).

## Question
`app.js` creates the FaceLandmarker with `numFaces: 1`. Nobody has checked who "wins" when a friend leans into the selfie: the nearer/larger face, the left one, the one the user means? Not covered by `face-lost`, `face-degrade` or `face-noise` (all single face).

## Method
Real app face model (float16 `face_landmarker.task`, tasks-vision 0.10.14, IMAGE mode, CPU, headless Chromium 149) + real `faceFeatures`/`MEMES`.
Composites 1280x480 (two 640x480 slots, grey background) of the CC BY Hadjikhani frames already used by `face-degrade` (4 frames, 3 actors): 6 (user, bystander) pairs with different expressions, e.g. user neutral + bystander smiling; user smiling + bystander neutral.
Layouts: equal size; bystander at 0.7/0.5/0.3 of the user's size; user at 0.7/0.5 of the bystander's size; each with user on the left and right = 72 composites. Detected with numFaces 1 (the app's setting) and numFaces 2 (to see how many faces are found).
Caveat: synthetic side-by-side (no overlap, no occlusion, studio faces), 4 source frames. A mechanism test, not a rate.

## Results
Which face the one-face model returned ("USER" = the face meant to drive the meme), 12 composites per layout:

| layout | USER | BYSTANDER |
|---|---|---|
| equal size | 6 | 6 |
| bystander 0.7 / 0.5 / 0.3 of user | 12 / 12 / 12 | 0 |
| user 0.7 / 0.5 of bystander | 0 / 0 | 12 / 12 |

- **The larger face always wins; left/right never mattered** (any size difference of 30 % decided all 48 non-equal cases). At equal size it is a coin flip per image (6/6; `anger_0|happy` userL→bystander, userR→bystander, but `happy|anger` equal→user), i.e. whichever the detector ranks first.
- When the bystander wins, the meme is the bystander's: neutral user + smiling friend → smile/smug; smiling user + neutral friend at user 0.5 → "stare".
- numFaces 2 finds both faces in all equal/0.7 layouts but only 6/12 at 0.5 and 0/12 at 0.3: a face at 0.3 (~190x145 px of a 640 frame) is found by neither setting, so a far-away bystander is harmless.
- Side effect: the same smile frame turns "smile" into "smug" when its position/scale changes (4 cases), i.e. the 0.35-ish smile ramp sits close to the smug score; not investigated further.

## Reading
`numFaces: 1` behaves like "biggest face wins", which matches what a phone selfie wants (the holder is closest) as long as the friend is not at the same distance. The failure case is a group selfie, the main social use of a meme camera: two similar-sized heads give an arbitrary face, and the choice can flip frame to frame (EMA/dwell would then smooth between two people's expressions, not noise). Not wrong, but not documented either.

## What the planner should do next
- No code change recommended now. Add one line to the README/DEMO "known behaviour": the largest face in view controls the meme; two same-size faces give an unpredictable one.
- If group selfies matter (owner call): options are (a) keep as is, (b) numFaces 2 and pick the largest/most central deterministically (needs landmarks bbox; ~+CPU of a second face pass, see `frame-cost`), (c) per-face memes (new feature). A real two-person test belongs in the M2 self-recorded set (two people, equal distance, one smiling).
- Harness reuse: `lab/multi-face/page.html` composes any two PNGs from the face-degrade frame dir.

# Hand rotation on real hands: only thumbs-up is orientation-bound, and it tolerates about ±30°

## Question
`hand-invariance` (2026-11-18) rotated a *synthetic* hand: thumbs-up fired from −50° to +75°, the other four at every angle.
Is that true for real hands at the true image aspect? A phone held at an angle, a leaning user or a sideways pose all rotate the hand.

## Method
- `lab/hand-rotation/sim.mjs`: ~1,900-2,000 real HaGRIDv2 test hands per mapped class (like, call, fist, one, palm, stop;
  single-hand, true aspect from the `exact-aspect-slices` JPEG headers). Each is rotated about the wrist in pixel space
  (x·aspect, y), from −180° to +165° in 15° steps, then run through the real `handFeatures` at its true aspect.
  Output `output.txt`; positive angles are clockwise on screen.
- `dest.mjs`: where a rotated `like` hand ends up (`output-dest.txt`).
- `angle.mjs` + `memes-angle.js` (copy of memes.js, thumbs-up y test replaced by a cone test on thumb 2→4): `output-angle.txt`.
  The 33 non-like classes have no known aspect, so they use 0.75 (72 % of images are 3:4 portrait, `image-aspect-recall`).

## Results
1. **Fist, pointing, open palm and shaka do not change at any angle.** Recall at 0° equals recall at all 24 angles (fist .96→.96-1.00, one .99, palm .95,
   shaka .64, stop .03 as already known). The synthetic result holds for real hands. Rotation adds nothing to the M1 recall numbers.
2. **Thumbs-up is the only orientation-bound gesture.** Recall .98 at 0°, .96 at −15°, .95 at +15°, .84/.81 at ∓30°, .64/.58 at −45°/+45°,
   .53/.44 at −60°/+60°, .33/.27 at ±75°, .07/.06 at ±90°, 0 beyond. The 80 %-of-peak tolerance is −30°..+30° on real hands (synthetic gave −50°..+75°: real thumbs are shorter/more bent than the synthetic one). It is symmetric.
3. **A tilted thumbs-up becomes a fist, not nothing.** Of real `like` hands: at 45° 58 % thumbs-up / 41 % fist; 60° 45 / 55; 90° 6 / 94; 135-180° 0 / 99 % fist.
   So a thumbs-up held sideways shows the "fist bump" cat (and "angry fist" with a yelling face), never the thumbs-up drawn cat.
4. **The current y-test is already about a 60° cone.** Replacing it by "thumb 2→4 within θ of vertical" gives, at upright: cur .98, θ=30° .78, 45° .96, 60° .98.
   With a θ=60° cone the tilt curve equals the current one within .02-.06 (±30°: .89/.87 vs .84/.81; ±60°: .53/.45 vs .52/.45). Widening further trades
   against false triggers on other hand classes: pooled thumbsUp fire rate on 96k non-like hands is cur 0.49 %, cone 45° 0.37 %, 60° 0.53 %, 80° 0.68 %; the extra fires
   come from `no_gesture` (8.0 % at 60° vs 10.6 % today), `grip` (7.2 % vs 6.1 %) and `fist` (3.4 % vs 3.3 %). A cone test is a small, mildly better
   replacement (same recall, fewer false fires at θ≈45-60°), but it does not buy tilt tolerance: the 50 % point stays near ±55°.

## What this means
- Orientation is not an M1 issue: the benchmark upright poses are representative for four of five gestures.
- For thumbs-up the app needs gravity, because "thumb up" and "thumb down" are the same hand shape relative to the wrist (dislike→fist is already a documented
  look-alike). Tolerance can only be bought with a device or head-roll reference (e.g. the face roll the app already measures), not with a wider cone.
- Cheap option, not decided here: rotate the hand by the measured head roll before the thumb test, so a user who tilts their head and hand together still gets thumbs-up. Untested: needs real tilted-head clips.

## What the planner should do next
- Add one line to README/DEMO: thumbs-up must be within about ±30° of upright; sideways it shows the fist cat. No code change needed for M1.
- Optionally a follow-up (owner call) to try head-roll compensation using the face-clip replay; success = thumbs-up recall ≥.8 at ±45° tilted-with-head with no change at 0°.
- Replace the y-test by the θ≈50° cone only if the owner wants fewer `no_gesture` thumbs-up fires (cur 10.6 % → ~6-8 %); recall unchanged.

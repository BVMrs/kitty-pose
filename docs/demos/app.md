# The app: strike a pose, get the cat

## What it does and why
You open the page on a phone, allow the front camera, and make a face or hand pose. The app shows the cat meme that
matches (mouth open → pop cat, thumbs up → "it's fine", ...). The shutter makes a 4:5 meme (you on top, the cat
below) and opens the share sheet. The question: can pose detection run entirely on the device, fast enough on a
2024 iPhone, with nothing uploaded? The pose → meme table is in the [README](../../README.md).

## Concepts implemented
- **On-device landmarks.** MediaPipe Tasks Vision 0.10.14 in the browser (WebAssembly + WebGL): Face Landmarker
  (478 landmarks + 52 ARKit-style blendshape scores) and Hand Landmarker (21 landmarks per hand). See
  <https://ai.google.dev/edge/mediapipe>. The page loads the library and the two `.task` models (~3.8 MB and
  ~7.8 MB) from jsDelivr / Google storage; the video never leaves the device.
- **Rules, not a classifier.** `memes.js` turns blendshapes and landmarks into features (`faceFeatures`,
  `handFeatures`: jaw open, brow raise, head roll, finger extension, hand at chin, ...) and scores every meme 0..1.
  Eye-wide and brow cues follow FACS action units (AU1+2 brows raised, AU1+4+15 sadness).
- **Stable choice.** `createChooser()` smooths each score (EMA) and a new meme must lead for ~0.2 s before it is
  shown, so the cat does not flicker; a stall (hidden tab, camera flip) resets the state.
- **Cats from parts.** `cats.js` draws cats for poses without a photo; photos in `assets/` are the owner's.
- **Snap crop.** `crop.js` crops the frame like the live `object-fit: cover` box ([snap-check](snap-check.md)).
- **Offline.** `sw.js` precaches shell, photos, library, models and fonts ([offline-check](offline-check.md)).

## How to run it
```sh
python3 -m http.server 8000      # from a clean checkout; then open http://localhost:8000
npm test                         # 67 tests, ~5 s, no network, no camera
```
The camera needs `localhost` or HTTPS. For a phone use the deployed page (<https://bvmrs.github.io/kitty-pose/>) or
any HTTPS tunnel. First load downloads ~28 MB (library, both wasm variants, models, fonts), all from the app's own origin; later visits are cached. Needs any
modern browser with a camera; on a phone-sized viewport it matches the target use. Settings → "show detection
scores" shows the live scores for tuning thresholds.

## Sample results
There is no scripted screenshot run; the app's behaviour is checked by the other demos and `npm test`. Run
2026-11-29, commit `9ffefaa`:

```
$ npm test
# tests 67
# pass 67
# fail 0
# duration_ms 4365
```
Read: the logic tests (features, chooser, crop, service worker, CSP, replay of recorded dumps) pass. This says
nothing about camera feel or speed on a real phone; for the pose-to-meme outcome on real clips see
[face-regression](face-regression.md), and for hands [hagrid-eval](hagrid-eval.md).

## Limits and next steps
- Not run on the owner's 2024 iPhone (Safari, front camera): frame size, speed and GPU delegate are unverified.
- No recorded clips of the owner's own poses yet; the committed clips cover neutral, anger, fear and happiness only.
- Hand rules are weak for some gestures (see [hagrid-eval](hagrid-eval.md)).

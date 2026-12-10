# mp-upgrade: is moving from tasks-vision 0.10.14 to 1.3.0 safe, and what does it cost?

## Question
`app.js` pins `@mediapipe/tasks-vision@0.10.14` (May 2024). npm latest is **1.3.0** (2026-12-03; 1.0.0 on 2026-07-28, 0.10.35 before it).
The open "self-host MediaPipe" PR will freeze whichever version it vendors, so the choice should be made first. Does 1.3.0 change what the
app sees (hand landmarks, hence recall), does the app's API usage still compile, and what does it cost in bytes and speed?

## Method
- Unpacked both npm tarballs (registry.npmjs.org) and compared sizes, `package.json` exports and `vision.d.ts` for the calls `app.js` makes
  (`FilesetResolver.forVisionTasks`, `{Face,Hand}Landmarker.createFromOptions`, `modelAssetBuffer`, `delegate`, `detectForVideo`,
  `faceBlendshapes`, `landmarks`).
- A/B in headless Chromium 149 (SwiftShader, CPU delegate) with the `model-in-loop` harness reworked as `lab/mp-upgrade/`: same 660 HaGRID 384p
  images (60 per class, 11 classes, cj-mills sample), same float16 `hand_landmarker.task` (7,819,105 B, identical file both runs), `numHands: 2`,
  real `memes.js handFeatures` at true image aspect. Only the package (JS bundle + wasm) differs; both served locally from the unpacked tarballs.
  Output `lab/mp-upgrade/output.txt`. Face model not run (hand path only); one run each.

## Results
| | 0.10.14 | 1.3.0 |
|---|---|---|
| wasm (SIMD) raw / gzip -9 | 9.42 MB / 2.86 MB | **14.94 MB / 4.25 MB** (+58 % / +49 %) |
| no-SIMD wasm variant | shipped (9.29 MB) | **gone**; replaced by a `_module_` variant (14.94 MB) used with `useModule` |
| JS bundle | 136.9 kB | 155.8 kB |
| model init (wasm compile + create), CPU, this box | 985 ms | 559 ms |
| detect per image (CPU, SwiftShader box, IMAGE mode) | 103 ms | 128 ms |
| hand found (of 660) | 585 | 585 (identical per class) |
| same first-firing gesture | | **660 / 660** |
| max abs landmark difference (x,y,z, all hands) | | 0.00023 |

- Recall is unchanged per class (like .75, call .55, fist .87, one .80, palm .77, stop .13, as in `model-in-loop`), because the landmarks are
  numerically the same to 2e-4. The runtime upgrade does not move any M1/M3 number, so thresholds tuned offline stay valid.
- API: no change in the calls `app.js` uses; `forVisionTasks` gains an optional `useModule`, `Landmark` gains optional `presence`. d.ts diff
  for the result and options types was empty apart from that. (Types only; the face landmarker and blendshape output were not executed.)
- Cost: wasm is the big mover. The cold-start note measured the 0.10.14 wasm at 2.0 MB brotli on jsDelivr; scaling by the gzip ratio gives
  roughly 3 MB (estimate, not measured) i.e. about +1 MB on a 13.7 MB cold visit (+7 %), or +5.5 MB raw in the SW cache/repo if self-hosted
  (the PR would commit 14.9 MB wasm instead of 9.4 MB, plus a 1.4 MB NOTICE file).
- Timing numbers are from a software-GL desktop box; the init gain and detect loss are not evidence about a phone.
- Not checked: iOS Safari (no device), GPU delegate behaviour (console shows the WebGL context only in SwiftShader), face landmarker output,
  and whether jsDelivr's `+esm`/CSP assumptions hold (the repo uses the `.mjs` file, which still exists).

## What the planner should do
1. Self-host PR: decide the version once. Vendoring 0.10.14 keeps today's behaviour and 9.4 MB wasm; 1.3.0 gives identical hand landmarks but
   +5.5 MB repo/cache and a different wasm file name layout (`vision_wasm_module_internal.*` exists next to `vision_wasm_internal.*`;
   `forVisionTasks` picks one). Recommendation: pin 0.10.14 in that PR (no behaviour risk), and treat 1.x as a separate upgrade gated by the
   phone smoke test (M2), since only the face path and iOS Safari are unverified.
2. Do not leave it unpinned/floating: 0.10.14 is 19 releases old, so any bug fix (iOS) is not available until someone upgrades deliberately.
3. When M2 exists, run the face-clip regression (`docs/demos/face-regression.md`) against 1.3.0; that is the remaining gate.

Sources: https://registry.npmjs.org/@mediapipe/tasks-vision (version times, tarballs); `lab/model-in-loop/` harness; `lab/2026-12-08-cold-start.md`.

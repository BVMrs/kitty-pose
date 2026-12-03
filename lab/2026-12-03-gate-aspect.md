# Re-running gate-sensitivity on true-aspect coordinates: the gate gets blinder to the thumb-height constant and the charter bars fail on 2 gestures, not 3

## Question
[gate-sensitivity](2026-12-02-gate-sensitivity.md) measured how small a finger-constant change an `--check` floor catches, at aspect 1. [eval-aspect](2026-12-03-eval-aspect.md) showed the app runs at the video aspect and recommended re-running it. Does the conclusion (ratchet floor of 0.5 pt; charter bars fail today) survive an app-faithful eval?

## Method
`lab/gate-aspect/sens.mjs` is `gate-sensitivity/sens.mjs` with a per-hand aspect: x differences are multiplied by the hand's true image aspect (JPEG-header sizes from `lab/exact-aspect-slices/sizes`, EXIF-aware, mapped classes only; the 28 unmapped classes have no sizes and get an imputed 0.75, 72% of mapped hands are 3:4). The replica of `handFeatures` is asserted equal to the real `memes.js` `handFeatures()` on all 175,871 hands before anything prints (stronger than before: it compares predictions, not the confusion table). Same 40 single-constant mutants (4 constants x 10 scales), same score (worst recall drop or false-trigger rise, in points). `ASPECT_MODE=one node lab/gate-aspect/sens.mjs` reproduces the old aspect-1 numbers exactly (cross-check passed: thumbsUp 84.9, FT 5.1, same table). ~40 s, no GPU. Output: `lab/gate-aspect/output.txt`.

## Results
Baseline, true aspect: thumbsUp 97.7, shaka 62.1, fist 96.3, pointing 99.0, openPalm 49.0, false trigger 2.5% (imputed aspect for the unmapped classes; false-trigger-exact's measurement with true sizes is the better figure, 0.4% on look-alike-free classes).

Worst-metric drop (points), true aspect vs aspect 1 in brackets:

| const | x0.9 | x1.05 | x1.1 | x1.2 |
|---|---|---|---|---|
| ext 1.12 | 0.4 (1.1) | 0.0 (0.1) | 0.3 (1.1) | 48.3 (58.5) |
| th 1.1 | 0.2 (0.5) | 4.5 (4.0) | 27.8 (15.6) | 71.8 (65.2) |
| thIdx 0.55 | 3.2 (3.0) | 5.9 (5.9) | 13.1 (11.7) | 26.9 (22.8) |
| up 0.35 | 0.1 (0.3) | 0.2 (2.0) | 0.7 (5.2) | 1.7 (14.3) |

Mutants caught (of 40) and smallest caught change per constant (ext / th / thIdx / up):

| margin | true aspect | aspect 1 |
|---|---|---|
| 0.5 pt | 17: ±20% / ±3% / ±1% / ±10% | 25: ±10% / ±1% / ±1% / ±3% |
| 1 pt | 15: ±20% / ±3% / ±1% / ±20% | 19 |
| 2 pt | 10: ±20% / ±5% / ±3% / none | 13 |
| 5 pt | 7: ±20% / ±10% / ±5% / none | 9 |

- Charter bars (recall >= .85, FT <= 10%) at true aspect: thumbsUp passes (.977), shaka (.62) and openPalm (.49) FAIL. At aspect 1 thumbsUp also fails (by 0.14 pt). So `--check` against the charter bars is still red on today's code, but for two real reasons, not three.
- The gate goes blind to the thumbs-up height `up`: at aspect 1 a +10% change costs 5.2 pt, at true aspect 0.7 pt (thumbsUp is saturated near 98%, so a stricter height barely lowers recall). Nothing on this dataset constrains `up` below ±20%; the `hand-invariance` tilt failures are the only guard.
- `th` is more sensitive at the strict end (x1.1: 27.8 vs 15.6 pt) and less at the loose end: with true aspect the thumb has real margin on the loose side, so a loosened `th` is free and a tightened one fails fast.
- The 0.5-pt ratchet still catches ±1% thIdx, ±3% th, but catches 17/40 mutants instead of 25: the aspect-1 gate flagged more mutants only because the squeezed coordinates sat closer to the thresholds (thumbsUp .849). A true-aspect baseline is a weaker but honest gate.

## What the planner should do next
1. Put the true-aspect row in the eval and base the ratchet on it (eval-aspect step 1 already asks for a pinned sizes table). The ratchet recommendation from gate-sensitivity stands: 0.5 pt is enough for a deterministic dataset.
2. Do not rely on M1 recall to guard `up` (thumbs-up height) or the extended-finger ratio below ±20%: add a pinned synthetic-hand test for them (see [mutation](2026-11-23-mutation.md), which found 17 invisible finger mutants).
3. Charter wording: with true aspect only shaka and openPalm miss the .85 bar; [iso-resweep](2026-11-24-iso-resweep.md)'s shaka patch (shakaThumb .2) fixes shaka, openPalm is a label decision ([stop-discriminator](2026-11-24-stop-discriminator.md)).
Limits: single-constant mutants; false-trigger rate here uses an imputed aspect for unmapped classes; sizes cover mapped classes only.

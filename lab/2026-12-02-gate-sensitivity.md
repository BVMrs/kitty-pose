# How tight must `eval-hagrid.js --check` be to catch a threshold regression?

## Question
AC-3 (`--check`) is the only M1 criterion failing in `bash demo/acceptance.sh` (the other four pass; run today, 28 s), because the thresholds wait on the
owner. The charter proposes bars of recall ≥ 0.85 and false trigger ≤ 10 %. M3 uses `--check` as its regression gate. Two questions:
(1) do the charter bars even pass on today's code? (2) for a floor set at "baseline minus M points", how small a change to the finger constants does it catch?

## Method
`lab/gate-sensitivity/sens.mjs` (run: `node lab/gate-sensitivity/sens.mjs`, ~20 s, output in `output.txt`). It loads the 175,871 HaGRID test hands once and
re-implements `fingerState`/`handFeatures` (aspect 1, no face, as `eval-hagrid.js` does) with the four numeric constants as parameters:
`ext` 1.12 (finger extended), `th` 1.1 and `thIdx` 0.55 (thumb tests), `up` 0.35 (thumbs-up height). The replica is asserted cell-for-cell identical to
`evaluateDir()` before any number is printed. Each constant is scaled alone by ×0.8 … ×1.2 (10 steps, 40 mutants). Score of a mutant = the worst
drop in points of any of the 5 recalls, or the rise of the false-trigger rate. A gate with margin M fails the mutant if that exceeds M.
The data is fixed, so the gate is deterministic: a margin is a tolerance for intended change, not noise cover.

## Results
1. **The charter bars fail on today's code.** Baseline: thumbsUp .849 (bar .85, misses by 0.14 pt), shaka .537, openPalm .503; fist .945, pointing .989,
   false trigger 5.1 % pass. So `--check` against the charter bars is red at baseline; AC-3's "and 0 at the baseline" needs either a ratchet or the
   threshold patch from [exact-aspect-slices](2026-11-25-exact-aspect-slices.md) first. thumbsUp sits on the line: any bar written as `>= .85` would also be
   fragile to a one-hand change of dataset.
2. **Sensitivity is very uneven** (worst-metric drop, points):

   | const | ×0.9 | ×0.95 | ×1.05 | ×1.1 | ×1.2 |
   |---|---|---|---|---|---|
   | ext 1.12 | 1.1 | 0.5 | 0.1 | 1.1 | **58.5** |
   | th 1.1 | 0.5 | 0.3 | 4.0 | 15.6 | 65.2 |
   | thIdx 0.55 | 3.0 | 1.6 | 5.9 | 11.7 | 22.8 |
   | up 0.35 | 0.3 | 0.1 | 2.0 | 5.2 | 14.3 |

   The extended-finger ratio is flat for ±5 % (≤ 0.5 pt) and then falls off a cliff (×1.2 loses 58 pt). Loosening a constant (×0.8–0.95) is nearly free to the
   metrics (≤ 1.1 pt for ext, th, up) because the gestures have wide margins on that side; tightening hurts.
3. **What a floor catches:** of 40 single-constant mutants,
   | margin below baseline | caught | smallest caught change (ext / th / thIdx / up) |
   |---|---|---|
   | 0.5 pt | 25 | ±10 % / ±1 % / ±1 % / ±3 % |
   | 1 pt | 19 | ±10 % / ±3 % / ±3 % / ±3 % |
   | 2 pt | 13 | ±20 % / ±5 % / ±3 % / ±5 % |
   | 3 pt | 11 | ±20 % / ±5 % / ±3 % / ±10 % |
   | 5 pt | 9 | ±20 % / ±10 % / ±5 % / ±10 % |
   A 5-pt-slack gate (the sort of margin a user-bootstrap interval would suggest, see [user-split](2026-11-24-user-split.md)) lets a 10 % change of the thumb
   constants through only once it costs 5 pt; a 0.5-pt ratchet catches ±1–3 % on the thumb constants.
4. **Blind spots no margin fixes:** `ext` ×0.8 to ×1.05 changes nothing the gate can see (≤ 1.9 pt even at ×0.8), and the eval's aspect-free coordinates
   mean the gate measures a different number from what the phone computes ([image-aspect-recall](2026-11-24-image-aspect-recall.md)). Also, a one-sided floor
   ignores improvements, so a patch that raises shaka .54→.96 would leave the floor stale unless the floors are re-ratcheted.

## What the planner should do next
- Do not ship `--check` with the charter bars as the default: it fails today (thumbsUp by 0.14 pt, shaka, openPalm). Either (a) ratchet: store the baseline
  numbers in a tracked file, fail if any recall drops > 0.5 pt (or false-trigger rises > 0.5 pt), and print "improved, update baseline" when a metric rises
  > 0.5 pt; or (b) land the owner-approved thumb patch first and use the charter bars. (a) needs no owner decision and is the stronger regression gate; the
  charter bars can be added as a second, informational line.
- Since data are deterministic, 0.5 pt is enough slack; the user-clustered interval matters only if the dataset changes.
- Have the gate run in aspect-corrected coordinates (or add a second row), otherwise it guards a number the app does not use.
- Owner question for later (not asked here): ratchet vs charter bars for AC-3.

## Limits
Single-constant mutants only; combined changes and logic changes (conditions, `curled` rules) are covered by [mutation](2026-11-23-mutation.md). No bootstrap here.

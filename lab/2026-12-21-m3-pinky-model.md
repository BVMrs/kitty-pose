# m3-pinky-model: does the thumb-to-pinky veto hold on the app's real hand-model landmarks for `little_finger`?

## Question
`m3-model` / `m3-model-more` left one piece open: the M3 patch's headline false trigger (pinky-only → shaka, 21.6 % on HaGRID annotation landmarks without the veto, 0.9 % with) was untested on landmarks from the app's own model, because the v1 sample has no `little_finger` or `hand_heart`. Does the veto still matter and still work there?

## Method
- Closed the data gap: the official HaGRID v2 per-class zips on the Sber host (52 GB each, `Accept-Ranges`) can be Range-read. `lab/dup-real/zipls.mjs` fails on them (per-entry zip64 offsets), so `lab/m3-pinky/zipls64.mjs` adds zip64 extra-field parsing. `fetch-images.mjs` takes 100 evenly spaced images (uuid-sorted, so effectively random) from `little_finger`, `hand_heart`, `rock` (full size, ~1 MB each).
- App's real hand model (vendored tasks-vision 0.10.14, CPU, IMAGE mode, numHands 2, default confidences, headless Chromium 149) via `lab/m3-pinky/run.mjs` + `page.html`. Images are downscaled to 384 px short side on a canvas first (full size ran past the 10-min background limit; 384p matches the v1 sample used before). True aspect.
- `lab/m3-model/run.mjs` over four textual copies of the real `memes.js` (`lab/m3-candidate/patch.mjs`): master; `t2` (shaka thumb test t2 .2 only); full6 (t2 .2 + tp .6 + thumbsUp up .25); full8 (tp .8). Hand 0, first fired of the five hand gestures. Output: `lab/m3-pinky/output.txt`. Images/rows stay in git-ignored `.agent-work/`.

## Results (% of images with a hand found; found 89-100 of 100)
| class (found) | variant | shaka | other fired | none |
|---|---|---|---|---|
| little_finger (97) | master | 3.1 | fist 3.1, pointing 6.2, palm 8.2 | 79.4 |
| | t2 only | **11.3** | same | 71.1 |
| | full6 (tp .6) | **2.1** | same | 80.4 |
| | full8 (tp .8) | **1.0** | same | 81.4 |
| rock (89) | master / full6 / full8 | 0 / 0 / 0 | pointing 2.2, palm 1.1 | 96.6 |
| | t2 only | 1.1 | | 95.5 |
| hand_heart (100) | all four | 0 | palm 16.0 (every variant) | 84.0 |

1. **The veto is needed and works on model landmarks**: t2 alone raises little_finger→shaka 3.1 → 11.3 % (3 → 11 of 97 hands); tp .6 brings it to 2.1 % (2 hands), tp .8 to 1.0 % (1 hand). Final shaka false triggers on little_finger are below master's.
2. **The absolute rate is much lower than on annotations** (11.3 % vs 21.6 % without veto). On the real model many pinky-only hands are not detected as pinky-only at all (79 % fire nothing), so the annotation-based number overstates the risk, but the direction and the fix agree.
3. rock and hand_heart: no shaka under full6/full8. `hand_heart` fires openPalm on 16 % of images on every variant, including master (not a patch effect; heart gesture is two hands, hand 0 only is scored).
4. With `m3-model` and `m3-model-more`, the patch's two key claims (shaka +27 pts; no new false triggers) now hold on real model landmarks for all 21 classes tried, including the one class where false triggers actually arise.

## Caveats
n = 100 per class (89-100 found), CIs ±5-7 pts, so "3 vs 2 vs 1 hands" among variants is noise; the robust claim is t2-alone ≈ 11 % vs veto ≈ 1-2 %. Stills only; images downscaled by a canvas (the app feeds video frames, no such step); random v2 train-set images, not the user-disjoint test split, which doesn't affect a fixed-threshold evaluation; hand 0 only.

## What the planner should do next
- The M3 patch PR may cite: shaka veto (tp .6) holds on real model landmarks, little_finger→shaka 2.1 % vs 11.3 % without it. tp .6 vs .8 is not distinguishable here; keep .6 (recall side was measured in `pinky-veto-val`).
- Drop the `m3-model` follow-up about little_finger on model output; it is closed.
- Tooling note: `lab/m3-pinky/zipls64.mjs` is the zip reader to use for any v2 per-class zip; `demo/fetch-hagrid.mjs` is unaffected (annotation zip is small).

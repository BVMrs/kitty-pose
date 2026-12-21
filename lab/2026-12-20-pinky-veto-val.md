# pinky-veto-val: does the thumb-to-pinky veto hold on HaGRID's untouched val split?

## Question
`pinky-veto` (same day) chose `tp > .8` (thumb tip to pinky MCP, in hand sizes) on the test split it was scored on and said "re-run on val before merging".
Does the veto transfer to val (user-disjoint from test, see `val-holdout`), and is .8 still the right value?

## Method
`lab/pinky-veto-val/run.mjs` (output: `output.txt`). Val annotations fetched by Range from the pinned HaGRID zip (64 MB transferred, `rangezip.py`).
Val image sizes are not fetched, so every hand, in test and in val alike, gets an aspect drawn with a seeded RNG from the pool of true test aspects
(same method as `val-holdout`). Unlike `pinky-veto`, this uses ALL hands of the 28 unmapped classes (146k test, 89k val), all 4.9k/3.0k `call`
and all `little_finger` (4,918 test / 2,952 val; 1,821 / 477 users), not the 494 sampled. Deterministic, Node only.

## Results (shaka fires, % of class; imputed aspect)
| thumb test | call recall test / val | little_finger test / val | all unmapped test / val |
|---|---|---|---|
| master t2>.55 | 58.9 / 58.9 | 6.4 / 8.1 | 1.0 / 1.0 |
| patch t2>.2 | 93.6 / 94.2 | **21.5 / 25.6** | 1.7 / 1.8 |
| t2>.2 tp>.5 | 93.3 / 93.9 | 3.4 / 3.4 | 1.0 / 1.0 |
| t2>.2 tp>.6 | 92.5 / 93.2 | 1.2 / 1.8 | 0.8 / 0.8 |
| t2>.2 tp>.7 | 91.3 / 91.7 | 0.8 / 1.1 | 0.6 / 0.7 |
| t2>.2 tp>.8 | 88.9 / 89.5 | 0.4 / 0.5 | 0.5 / 0.6 |
| t2>.2 tp>1.0 | 81.4 / 81.1 | 0.2 / 0.3 | 0.4 / 0.5 |

1. **It transfers.** Val matches test within about 1 pt on every column (call recall +0.6, little_finger +0.1..4 pts, all-unmapped +0..0.1). The pinky-only
   false trigger of the bare patch is real on val too (25.6 %, 477 users), and `tp` removes it there (.8: 0.5 %). `rock` stays at 0.0 %.
2. **The recall cost of .8 is bigger than `pinky-veto` reported: -4.7 pts vs the patch (89.5 vs 94.2), not -1.0.** The difference is aspect: `tp` is a
   distance across the hand, so a wrong aspect smears it, whereas `pinky-veto` used true aspect for `call`. The app passes the true video aspect,
   so the true-aspect figure (95.2 %) is the realistic one for the app, but the imputed-aspect figure is what a val-based gate will show until val sizes are fetched.
3. **The curve is not flat past .6 on this data**: recall falls 93.2 → 91.7 → 89.5 while little_finger goes 1.8 → 1.1 → 0.5 %. `.6` (val: recall 93.2 %,
   little_finger 1.8 %, below master's 8.1 %) keeps nearly all the patch's gain; `.8` buys 1.3 pts less pinky-only firing for 3.7 pts of recall.
4. Master itself fires on pinky-only 6.4-8.1 %; every `tp >= .5` variant is below master.

## Caveats
- Aspect imputed (see above); a true-aspect val run needs val JPEG sizes (6x5,000 Range reads as in `exact-aspect-slices`, not done).
- Still HaGRID's own landmarks, not the app's model output (`model-in-loop`).
- `tp` was chosen on test; val agrees, but the choice among .5-.8 is a taste call between recall and pinky-only fires.
- Nothing here checks the veto against the rest of the M3 patch (thumbsUp `up .25`, which `val-holdout` already covered).

## What the planner should do next
- In the M3 thumb-patch PR use `tp > .6` (not .8) unless the owner cares more about pinky-only than a 1-3 pt recall edge; state the .6-.8 trade-off in the PR.
- If the eval is moved to val, fetch val image sizes first, otherwise `tp`-based rules read 4-6 pts low.
- Add the planned unit test (pinky up, thumb tucked → not shaka) with a hand whose `tp` is ~.5.

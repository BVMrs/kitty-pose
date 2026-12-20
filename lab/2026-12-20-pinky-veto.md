# pinky-veto: can the shaka patch keep its recall without firing on pinky-only?

## Question
`false-trigger-exact` (11-25) found the only new false trigger of the recommended patch (`shakaThumb .2`, `up .25`) is
`little_finger` (pinky up, thumb tucked) -> shaka, 3% -> ~21% of that class, and proposed a veto "`t1 > 1.1` with
`shakaThumb .2`" but said "not tried here". It is the last open item blocking an uncontroversial M3 thumb patch.

## Method
`lab/pinky-veto/run.mjs` (output: `output.txt`). HaGRIDv2 test landmarks from the cached annotations, every hand at its true
image aspect (JPEG-header sizes from `exact-aspect-slices` for `call`; sampled sizes from `false-trigger-exact` for the 28 unmapped
classes: 494 `little_finger`, 15,104 hands in all). `call` = 4,936 single-label hands. The shaka rule is today's
(`pinky out, index/middle/ring curled, thumb test`) with the thumb test varied. Existing features `t1` (tip-to-MCP9 / IP-to-MCP9) and
`t2` (tip-to-index-MCP / wrist-to-index-MCP) and one new one, `tp` = |thumb tip - pinky MCP| / hand size (wrist-to-MCP9), i.e. "thumb is
spread away from the pinky side". Deterministic, single run.

## Results (shaka fires, % of class)
| thumb test | call (recall) | little_finger | all 28 unmapped | unmapped excl. little_finger+hand_heart2 |
|---|---|---|---|---|
| master (t2>.55, t1>1.1) | 62.1 | 2.6 | 1.0 | 0.3 |
| t2>.2 (the patch) | 96.2 | **20.9** | 1.8 | 0.3 |
| t2>.2, t1>1.2 | 92.3 | 17.4 | 1.3 | 0.1 |
| t2>.2, t1>1.3 | 68.5 | 16.8 | 0.8 | 0.0 |
| t2>.4, t1>1.1 | 87.9 | 17.4 | 1.6 | 0.3 |
| t2>.2, **tp>.6** | 95.9 | 1.6 | 0.9 | 0.3 |
| t2>.2, **tp>.8** | **95.2** | **1.0** | 0.7 | 0.3 |
| t2>.2, tp>1.0 | 91.7 | 0.2 | 0.5 | 0.2 |

1. **The proposed `t1` veto does not work.** `t1` barely separates the two classes (little_finger t1 median .68 but p90 1.90;
   call p10 1.23): raising it to 1.2 only moves little_finger 20.9 -> 17.4 % while costing 4 pts of recall; at 1.3 recall collapses to 68 %.
   Raising `t2` does the same (.4: 17.4 %, recall 88 %). Existing features cannot do it.
2. **`tp` does.** Call hands spread the thumb away from the pinky (tp median 1.43, p10 1.11), a tucked thumb sits near it
   (little_finger median .54, p90 .92). With `t2>.2` plus `tp>.8`: shaka recall 95.2 % (-1.0 pt vs the patch), little_finger 20.9 -> 1.0 %
   (below master's 2.6 %), all-unmapped 1.8 -> 0.7 %. The curve is flat from tp .5 to .8 (recall 96.0 -> 95.2), so the exact value is not sensitive.
3. `rock` (index + pinky + thumb) never fires shaka in any set except 0.2 % under the patch, so the gesture-signature neighbours are not affected.

## Caveats
- `tp` was picked on the same test split it is scored on (one scalar, flat optimum, but not a held-out result). `val` annotations are
  in the cache; run the same script on them before merging.
- Landmarks are HaGRID's own annotations, not the app's model output (`model-in-loop` shows that model finds only ~55 % of shaka hands anyway).
- `little_finger` n = 494, so +-1-2 pts at these rates; a user-level split was not done.
- The veto adds one more distance to `fingerState`; nothing here measures whether pinky-only -> shaka is even undesirable (an owner taste call);
  it is just now free to avoid.

## What the planner should do next
- In the M3 thumb-patch PR, make the shaka thumb test `t1>1.1 && t2>.2 && d(tip4, h[17]) > .8*d(h[0],h[9])` instead of the bare `shakaThumb .2`
  (replace the `t1`-based veto suggested in `false-trigger-exact`); add one HaGRID-free unit test (pinky-up with tucked thumb must not be shaka).
- Re-run `run.mjs` on the HaGRID `val` split first (needs `fetch-hagrid` for val) and report both.
- Do not spend more effort on `t1`/`t2` for this: they cannot separate it.

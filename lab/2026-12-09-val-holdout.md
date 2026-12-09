# val-holdout: does the test-tuned threshold patch hold on HaGRID's val split?

## Question
Earlier labs (iso-resweep, gender-patch, exact-aspect-slices) tuned `shakaThumb .2` and `up .25` on the HaGRID **test**
split. PR "fetch the val split so M3 does not tune on test" assumes val is a clean holdout. Is it, and does the patch
transfer?

## Method
`lab/val-holdout/holdout.mjs` replicates `handFeatures` from per-hand ratios (same replica as exact-aspect-slices).
It runs master, `shaka.2 up.25` and `shaka.3 up.25` on test (128,225 hands) and val (76,910) from the cached
annotations. Val image sizes are not fetched, so both splits get an aspect drawn with the same seeded RNG from the pool
of true test aspects (72 % are 3:4 portrait). Absolute numbers therefore differ from exact-aspect-slices by a point or
two; the test-vs-val difference is the result. Output: `lab/val-holdout/output.txt`. Node only, no GPU.

## Results
- **User overlap test/val: 0 of 4,209 val users** appear in test (4,114 users). So val is a user-disjoint holdout,
  unlike the in-test parity split (user-split lab: 87 % leaky).
- Recall, test → val (pts):

| gesture | master | shaka.2 up.25 |
|---|---|---|
| thumbsUp | 84.4 → 83.0 (-1.5) | 87.8 → 85.8 (-2.0) |
| shaka | 58.7 → 60.0 (+1.4) | 93.5 → 94.5 (+1.0) |
| fist | 95.6 → 97.1 (+1.5) | 95.1 → 96.5 (+1.4) |
| pointing | 98.8 → 98.7 | 98.8 → 98.7 |
| openPalm | 44.4 → 42.6 (-1.7) | same (patch does not touch it) |
| false trigger, unmapped | 27.6 → 27.7 | 28.4 → 28.6 |
| no_gesture fires | 53.3 → 54.6 | 53.6 → 56.6 (+3.0) |

- The patch's gains transfer: shaka +35 pts on val, thumbsUp +2.8, nothing regresses beyond 0.6 pt vs master's own
  val/test drift. Test-vs-val drift is within about ±2 pts for every gesture, so a floor must have ≥2 pts slack if it
  is set on one split and checked on the other.
- The only drift that grows with the patch is no_gesture triggering (+3.0 on val vs +1.3 for master).
- thumbsUp with the patch is 85.8 on val: only 0.8 above a 0.85 bar (with imputed aspect; with true aspect it was ~.98).
  Do not treat the thumbsUp margin as comfortable until the eval uses the true image aspect.

## Caveats
Aspect is imputed, replica not the real function (it matched real `handFeatures` on 175,871 hands in gate-aspect).
No images, so image-level duplicates across splits are unchecked (only users).

## Next
- The val-split PR is justified: val is user-disjoint, so tune thresholds on val and report test once. Set `--check`
  floors from val with ≥2 pts slack.
- Fetch val image sizes (JPEG headers, as image-aspect2 did) if val is to become the tuning set, so the eval uses true aspect.
- no_gesture trigger rate (54–57 %) is the number to track in any patch; add it to the gate.

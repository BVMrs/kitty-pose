# precision-sources: the eval's precision column is mostly look-alikes (fist .20, pointing .15)

## Question
`demo/eval-hagrid.js` (charter AC-2) prints precision per gesture. Today it reads thumbsUp .84, shaka .64, fist .20,
pointing .15, openPalm .24. If the owner or PR #103's `--check` puts a floor on precision, which of these numbers
mean something, and where do the false fires come from? Not covered by hagrid-baseline (recall focus), false-trigger-exact
(shaka patch only) or meme-confusion (MEMES, not gestures).

## Method
`lab/precision-sources/run.mjs`: real `handFeatures()` on every HaGRID test hand (all 34 class files, 21-point hands),
prediction = first firing gesture (same as the eval). Every false fire is attributed to its source class group
(distinct "should fire none", no_gesture, look-alike/ambiguous, another mapped class). Run at aspect 1 (what the eval
does) and 0.75 (3:4 portrait, 72 % of HaGRID; see image-aspect-recall). Output: `lab/precision-sources/output.txt`.

## Results (aspect 1 / aspect 0.75)
| gesture | precision as printed | excluding look-alike classes | biggest false source |
|---|---|---|---|
| thumbsUp | .838 / .850 | .922 / .944 | fist 248, grip 156 (thumb-out fists) |
| shaka | .640 / .692 | .843 / .932 | hand_heart2 610, little_finger 480 (217 at .75) |
| fist | .196 / .185 | .833 / .925 | xsign 5,621, dislike 4,876, grip, point |
| pointing | .154 / .156 | .965 / .963 | thumb_index2 8,808, take_picture 6,345, thumb_index, mute |
| openPalm | .235 / .292 | .647 / .759 | hand_heart 5,883, holy, **four 2,128 (1,001 at .75)**, timeout |

- Fist and pointing precision are 80-85 % look-alike fires: 18,043 of 23,578 fist fires and 26,636 of 31,705 pointing fires. The
  look-alikes are 14 classes of ~5k hands against 5k true positives, so the printed number is set by how many look-alike classes
  the dataset happens to have, not by the app. It would "regress" if someone added a class to AMBIGUOUS... and nothing else.
- Real false positives are small: pointing 135 distinct + 17 no_gesture (of 31.7k), fist 54 + 110, thumbsUp 29 + 43.
- openPalm is the only gesture with a real precision problem: 2,547 fires on distinct classes, 2,128 on `four` alone
  (see stop-discriminator: four and stop are the same landmark shape). Aspect 0.75 halves it but it is still .76 excluding look-alikes.
- Aspect changes the precision story as it does recall: shaka precision excluding look-alikes .84 -> .93 at 3:4 (little_finger 480 -> 217).
- Dataset is class-balanced (~5k/class), not prevalence-realistic: precision here is a relative figure, not what a user sees.

## Recommendation for the planner
1. Do not put a floor on the raw precision column in `--check`: it cannot pass (fist/pointing < .2 by construction) and
   moves with the class grouping. Gate on recall plus the false-trigger rate (already planned), and report precision
   "excluding look-alikes" (the only version comparable across code changes), per-source rows in the JSON.
2. Label the column in the report ("includes look-alike classes") or drop it; today it reads as a defect to a reader of AC-2.
3. If one precision-like gate is wanted, use `openPalm` fires on `four` (2,128 today): it is the real regression canary for
   a loosened thumb test (see iso-resweep, stop-discriminator), and recall alone rewards loosening.
4. Evaluate at true or 3:4 aspect before fixing any number (eval-aspect).

No PR is broken by this; it is a caution for PR #103's threshold file.

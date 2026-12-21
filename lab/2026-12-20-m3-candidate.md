# m3-candidate: the whole proposed thumb patch, through the real `handFeatures`, on test and val

## Question
Earlier labs tuned three rules separately, on per-rule replicas: shaka thumb test `t2 .2` (threshold-sweep, iso-resweep), the pinky veto `tp` (pinky-veto, pinky-veto-val) and thumbsUp `up .25` (val-holdout).
Nobody has applied them together to the real `memes.js` and read the real eval's table on both splits. Is the combined M3 patch a clean win, and which `tp` should it ship with?

## Method
`lab/m3-candidate/run.sh` builds textual patches of the real `memes.js` (`patch.mjs`, which fails if an anchor is missing), copies `demo/` next to each, and runs the real `demo/eval-hagrid.js --split test|val --aspect 0.75 --json` (the aspect of the committed gate baseline, #94).
Val annotations re-fetched with `demo/fetch-hagrid.mjs --split val` (sha256 matches the pin). All hands, no sampling. Node only, ~4 min. Output: `lab/m3-candidate/output.txt`.
Patch: shaka branch uses its own thumb test `d(4,5)/d(0,5) > .2` plus `d(4,17) > tp * size` (the openPalm thumb test is untouched); thumbUp height `.35 → .25`.

## Results (real eval, aspect .75; test | val)
| variant | thumbsUp | shaka | fist | pointing | palm | stop | distinct false-trigger | no_gesture fires | little_finger→shaka |
|---|---|---|---|---|---|---|---|---|---|
| master | 96.0 \| 95.3 | 64.5 \| 64.9 | 96.0 \| 97.5 | 99.0 \| 98.8 | 78.9 \| 73.5 | 3.3 \| 4.3 | 2.5 \| 2.6 | 53.0 \| 54.5 | 4.4 \| 5.4 |
| shaka t2 .2 only | 96.0 \| 95.3 | 95.8 \| 97.1 | = | = | = | = | **3.8 \| 4.2** | 53.0 \| 55.8 | **21.6 \| 25.6** |
| + tp .6 | 96.0 \| 95.3 | 95.5 \| 96.7 | = | = | = | = | 2.2 \| 2.3 | 53.0 \| 55.8 | 0.9 \| 1.3 |
| + tp .8 | 96.0 \| 95.3 | 94.7 \| 95.8 | = | = | = | = | 2.1 \| 2.2 | 53.0 \| 55.8 | 0.4 \| 0.4 |
| **full6** (+ up .25) | 97.0 \| 96.1 | 95.5 \| 96.7 | 95.8 \| 97.3 | 99.0 \| 98.8 | = | = | 2.2 \| 2.3 | 53.0 \| 55.8 | 0.9 \| 1.3 |
| full8 | 97.0 \| 96.1 | 94.7 \| 95.8 | 95.8 \| 97.3 | = | = | = | 2.1 \| 2.2 | 53.0 \| 55.8 | 0.4 \| 0.4 |

1. **The combined patch is a clean win on both splits.** full6 vs master: shaka +31.0 (test) / +31.8 (val) pts, thumbsUp +1.0 / +0.8, distinct false-trigger 2.5→2.2 / 2.6→2.3 (below master, since `tp` also removes master's own pinky-only shaka), no regression above 0.2 pt (fist -0.2).
2. **The shaka thumb relaxation alone is not shippable**: distinct false-trigger rises 2.5→3.8 (test) and 2.6→4.2 (val), all of it little_finger→shaka (21.6 / 25.6 %). Do not merge `t2 .2` without the veto.
3. **`tp .6` vs `.8`** (real function, true-ish aspect .75): .8 costs 0.8-0.9 pt of shaka recall over .6 and saves 0.5-0.9 pt of little_finger firing. At aspect .75 the gap is 0.8 pt, much smaller than the 3.7 pt measured with imputed per-hand aspects in `pinky-veto-val`, confirming that figure was an aspect artefact. The two are within noise of each other; `.6` is the safer choice as before, `.8` is fine.
4. **Gate arithmetic** (thresholds.json, tolerance 0.01 recall / .005 false-trigger): the patch only improves shaka, thumbsUp and distinct false-trigger, and `fist` falls 0.2 pt (inside tolerance). The baseline must be re-stamped for shaka (.645 → ~.955), thumbsUp (.959 → ~.97) and distinct FT (.025 → ~.022) or the ratchet will not protect the gain. no_gesture fires on val 55.8 vs 54.5 on master: +1.3 pts, and that rate is far over the .25 target either way (owner-call territory, untouched here).
5. **Existing tests:** `node --test` on the repo with full6 swapped in: 83 pass, 0 fail, so no current test pins any of the changed behaviour; the PR needs its own tests (pinky-up/thumb-tucked → not shaka; thumb-up at .30 size height → thumbsUp).

## Caveats
- HaGRID's own landmarks at imputed constant aspect .75, not the app's model output on live frames (`model-in-loop`); true per-image aspect for val is still unfetched.
- Textual patch of `memes.js`, not a PR branch; the patched diff is two lines (see `patch.mjs`).
- Open palm (78.9/73.5 palm, 3.3/4.3 stop) is untouched; its fix needs a looser thumb test that raises no_gesture triggering (threshold-sweep), still an owner call.

## What the planner should do next
- Open the M3 patch as ONE PR: shaka-specific thumb test `t2 > .2 && tp > .6*size`, thumbUp `.25`; tests as in 5; re-stamp `demo/thresholds.json` from `node demo/eval-hagrid.js` on test, and confirm on val (numbers above are the expected values: shaka ≈ .955/.967, thumbsUp ≈ .970/.961).
- Mention in the PR that `t2 .2` without `tp` is a regression (3.8 % distinct false triggers).
- `lab/m3-candidate/run.sh` can be reused as the PR's before/after check.

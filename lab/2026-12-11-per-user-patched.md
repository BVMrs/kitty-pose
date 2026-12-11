# Does the thumb patch un-strand the shaka users? Per-user recall with the M3 candidate patch

## Question
`per-user` (12-11) found shaka stranding 31.6 % of HaGRID users (recall < 0.5; 6.8 % never trigger) and left open whether the
known patch (`exact-aspect-slices`: shaka thumb test `t2 > 0.2`, thumbs-up height `0.25`) fixes people or only the pooled number.

## Method
`lab/per-user/peruser.mjs` unchanged except `PATCH=1` loads `lab/per-user/memes-shaka2.js`, a copy of `memes.js` with exactly two
edits (thumbUp height 0.35 → 0.25; shaka branch uses `t2 0.2` instead of 0.55 for the thumb). Same 29.6k hands, true image aspect,
users with n >= 5 per class. Output: `output-patched.txt` (baseline in `output.txt`).

## Results
| class | pooled recall master → patch | users recall<0.5 | never triggers | recall 1 |
|---|---|---|---|---|
| shaka (250 users) | .631 → **.961** | 79 (31.6 %) → **1 (0.4 %)** | 17 (6.8 %) → **0** | 23.2 % → 79.2 % |
| thumbsUp (312) | .977 → .979 | 0 → 0 | 0 → 0 | 85.6 → 86.5 % |
| fist (329) | .963 → .960 | 3 → 3 (0.9 %) | 0 → 0 | 79.9 → 79.3 % |
| pointing, palm | unchanged | unchanged | unchanged | unchanged |
| stop → openPalm | .033 | 99.7 % | 81.1 % | unchanged (not touched by the patch) |

- The patch fixes shaka for people, not just on average: stranded users 79 → 1, and the remaining miss rate is below the i.i.d.
  expectation scale (the clustering gap is gone).
- No class gets worse at user level: fist loses 0.3 pts pooled but the same 3 users (0.9 %) sit under 0.5 before and after.
- The one remaining user-level failure is `stop` (flat hand, fingers together): 274 of 338 users never trigger. No threshold in the
  patch touches it (`stop-discriminator`: same landmark shape as `four`).

## What the planner should do next
1. The M3 patch can be justified on the user-level number too (shaka stranded users 31.6 % → 0.4 %); add "share of users below 0.5" to the
   M3 report as `per-user` proposed.
2. The remaining product gap is stop-palm. Either a README line telling users to spread their fingers for the wizard/palm meme, or an
   owner decision on accepting `four` look-alikes.
Caveat: HaGRID only (one pose per user per class, n of 5 to dozens), recall only; false triggers of the patched shaka rule are in
`false-trigger-exact`.

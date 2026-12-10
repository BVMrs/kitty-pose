# Decisions

## D-29: accuracy bar for `node demo/eval-hagrid.js --check` (charter open question 1, #97)
Option A: a regression gate now, target later. `--check` fails if a per-class recall (palm and stop separately) falls
more than 0.01 below, or a false-trigger rate (distinct classes; `no_gesture`, gated separately) rises more than
0.5 pt above, the baseline in `demo/thresholds.json`. The all-unmapped rate is printed, not gated. M3 raises the stored
values toward the target (recall >= 0.85, <= 10 % distinct, <= 25 % `no_gesture`); the file only ratchets.
Taken by default after 48 h without an owner answer. Re-measure the baseline once the image aspect is handled.

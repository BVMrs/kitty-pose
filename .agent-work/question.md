# Accuracy bar for `node demo/eval-hagrid.js --check` (charter open question 1, issue #97)

The baseline (HaGRIDv2 test split) misses the charter's 0.85 recall on 3 of 5 gestures: shaka 0.537, openPalm 0.503 (palm 0.901, stop 0.104), thumbsUp 0.849. Meeting it today would need `memes.js` changes, which M1 forbids. Numbers will move once the image aspect is handled.

Options:
- A. Regression gate now, target later. `--check` fails if per-class recall drops >0.01, or a false-trigger rate rises >0.5 pt, against the re-measured baseline in `demo/thresholds.json`. The file only ratchets up. M3 targets: recall >= 0.85 per mapped class (palm and stop separately), <= 10 % on distinct classes, <= 25 % on `no_gesture`.
- B. Fixed bar 0.85 / 10 % now. M1 stays red until M3.
- C. Drop `stop` and `call` from the mapped set. Not recommended; both are README poses.

False-trigger gate: distinct classes and `no_gesture` gated separately; the all-non-mapped figure is printed but not gated.

On approval, `demo/thresholds.json` is written with `"decided": true` and a note naming the owner's decision, and `--check` is implemented against it.

Recommended: Option A, gating distinct classes and `no_gesture` separately.
Default if unanswered in 48h: Option A as recommended. Record the re-measured baseline in `demo/thresholds.json` with `decided: true` and an owner-decision note.

# HaGRID gesture eval (`demo/eval-hagrid.js`)

## What it does and why
Question: when a real hand makes a gesture, do the hand rules in `memes.js` (`handFeatures()`) fire the right
gesture, and how often do they fire on hands that should trigger nothing? It runs the app's own code, unchanged, on
201,000 hand skeletons from a public dataset, so a threshold change in `memes.js` can be scored in seconds.

## Concepts implemented
- **Dataset:** HaGRIDv2 (Kapitanov et al., "HaGRID – HAnd Gesture Recognition Image Dataset", WACV 2024,
  <https://github.com/hukenovs/hagrid>), test split annotations with MediaPipe `hand_landmarks`, CC BY-SA 4.0
  variant. Only v2 has landmarks. 34 classes.
- **Gesture mapping:** like→thumbsUp, call→shaka, fist→fist, one→pointing, palm+stop→openPalm.
- **Three groups of classes.** *Mapped* classes are scored for recall and precision. *Look-alike* classes
  (dislike, xsign, grip, grabbing, point, take_picture, hand_heart, ...) are shapes a landmark rule cannot separate
  from a mapped gesture, so firing on them is printed but not counted as a false trigger. *Distinct* classes
  (peace, ok, rock, three, ...) should fire nothing; their trigger rate is the false-trigger rate.
- **Prediction** for a hand = the first of thumbsUp, shaka, fist, pointing, openPalm that fires, else none.
- **Fetch by HTTP Range:** `fetch-hagrid.mjs` reads the remote zip's central directory and downloads only
  `annotations/test/*.json`, checking each CRC-32 and a pinned sha256 of `SHA256SUMS`.

## How to run it
```sh
node demo/fetch-hagrid.mjs     # ~105 MB download (594 MB on disk) into ~/.cache/agent-data/kitty-pose/hagrid-v2
node demo/eval-hagrid.js       # ~12 s, one CPU core, no GPU; --json for machine-readable output, --dir DIR
```

### Val vs test, and `--check`
- `node demo/fetch-hagrid.mjs --split val` fetches `annotations/val/` (~64 MB, own pinned sha256, manifest
  `SHA256SUMS.val`); `node demo/eval-hagrid.js --split val` scores it.
- **Rule:** tune `fingerState`/`handFeatures` thresholds on **val**, report **test**, and never edit
  `demo/thresholds.json` after looking at a test run in the same PR (otherwise the reported number is fitted to the benchmark).
- `node demo/eval-hagrid.js --check [--thresholds FILE]` (default `demo/thresholds.json`: per mapped class a
  `min_recall`, plus `max_rate` for `distinct` and `no_gesture`, `decided`, the dataset sha256). Exit 0: all bounds
  met; 1: one `FAIL` line per violated bound; 3: `"decided": false` (the owner has not agreed the bar; the shipped
  file is a placeholder, so AC-3 stays red honestly). `npm test` covers the exit codes on `test/fixtures/hagrid`.

Options of the fetch: `--split test|val`, `--dest DIR` (or `$HAGRID_DIR`), `--url URL`, `--expect SHA256`, `--no-verify`. With the
cache already matching, nothing is downloaded. Needs only Node and network for the first fetch.

## Sample results
Run 2026-11-29, commit `9ffefaa`, HaGRIDv2 test split (sha256 `5ce00cd2…6012`); output trimmed:

```
$ node demo/fetch-hagrid.mjs
up to date: ~/.cache/agent-data/kitty-pose/hagrid-v2 (sha256 5ce00cd2609e1829…95986012)
$ node demo/eval-hagrid.js
34 class files, 24772 hands skipped (no 21 landmarks)
gesture    HaGRID class     n      recall  precision
thumbsUp   like           4940   0.849   0.838
shaka      call           4936   0.537   0.640
fist       fist           4877   0.945   0.196
pointing   one            4943   0.989   0.154
openPalm   palm+stop      9970   0.503   0.235

distinct gestures (13 classes)      5.1 %  (3251 of 64290)
no_gesture                         56.8 %  (345 of 607)
both together                       5.5 %  (3596 of 64897)
all unmapped incl. look-alikes     43.3 %  (63349 of 146205)
distinct, worst: four 42.8 %, little_finger 10.5 %, ok 6.6 %, middle_finger 1.9 %
```
How to read it: *recall* = of the hands in the mapped class, the share that fired the right gesture (thumbs up is
good, openPalm and shaka miss about half). *Precision* = of the hands that fired this gesture, the share from the
mapped class; it counts fires on every other class, look-alikes included, so it is low for fist and pointing
(many HaGRID classes are fist- or point-like hands). The false-trigger rate of 5.1 % on distinct gestures is
dominated by `four` (42.8 %: four fingers up is an open palm minus the thumb). The same numbers as the 2026-11-22
run in [../DEMO.md](../DEMO.md), as expected: the code did not change.

## Limits and next steps
- `--check` exists, but `demo/thresholds.json` is `decided: false` until the owner agrees the bar.
- HaGRID hands are shot from a distance at varied angles, not a selfie camera held at arm's length; the app's real
  recall may differ. The look-alike grouping is a judgement call (issue #32 discusses it).
- Face poses are not covered here: see [face-regression](face-regression.md).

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
node demo/eval-hagrid.js       # ~20 s (3 passes), one CPU core, no GPU; --json, --dir DIR, --sizes sizes.json
node demo/eval-hagrid.js --check   # exit 1 if recall or false triggers regress past demo/thresholds.json (D-29)
```

### Val vs test, and `--check`
- `node demo/fetch-hagrid.mjs --split val` fetches `annotations/val/` (~64 MB, own pinned sha256, manifest
  `SHA256SUMS.val`); `node demo/eval-hagrid.js --split val` scores it.
- **Rule:** tune `fingerState`/`handFeatures` thresholds on **val**, report **test**, and never edit
  `demo/thresholds.json` after looking at a test run in the same PR (otherwise the reported number is fitted to the benchmark).
- `node demo/eval-hagrid.js --check [FILE]` (default `demo/thresholds.json`, the baseline decided in issue #97) exits 1
  with one `FAIL` line per regression past the tolerance, 0 otherwise. `npm test` covers the exit codes on `test/fixtures/hagrid`.

Options of the fetch: `--split test|val`, `--dest DIR` (or `$HAGRID_DIR`), `--url URL`, `--expect SHA256`, `--no-verify`. With the
cache already matching, nothing is downloaded. Needs only Node and network for the first fetch.

## Sample results
**Aspect handling (#94).** HaGRID landmarks are normalised per axis, so `handFeatures()` needs the image's
width/height (the app passes `videoWidth/videoHeight`). The annotations carry no image size, so without a
`sizes.json` (`{ "<id>": [w, h] }`, in the dataset dir or `--sizes FILE`) the eval runs three times, assuming 9:16,
1:1 and 16:9, and prints the band. With sizes, each hand is scored at its image's aspect and hands with no known size
are counted separately (never as aspect 1); the report names the size source. Numbers published before 2026-12-06
(thumbsUp recall 0.849, false triggers 5.1 %) assumed square images and are only the 1:1 column below.

Run 2026-12-06, HaGRIDv2 test split (sha256 `5ce00cd2…6012`), 24,772 hands skipped (no 21 landmarks), 0 with unknown size
(aspect assumed); recall:

| gesture | class | n | 9:16 | 1:1 | 16:9 |
|---|---|---|---|---|---|
| thumbsUp | like | 4940 | 0.985 | 0.849 | 0.222 |
| shaka | call | 4936 | 0.725 | 0.537 | 0.311 |
| fist | fist | 4877 | 0.967 | 0.945 | 0.940 |
| pointing | one | 4943 | 0.990 | 0.989 | 0.978 |
| openPalm | palm+stop | 9970 | 0.288 | 0.503 | 0.680 |

False triggers on 13 distinct classes: 0.8 % (496 of 64,290) at 9:16, 5.1 % (3,251) at 1:1, 9.6 % (6,150) at 16:9.
How to read it: *recall* = of the hands in the mapped class, the share that fired the right gesture. Thumbs up swings
from 0.22 to 0.99 with the assumed aspect, so no one number is trustworthy until the real sizes are used. Precision
(in the full output) counts fires on every other class, look-alikes included, so it is low for fist and pointing.

## Limits and next steps
- True image sizes are not fetched yet (follow-up: Range-read JPEG headers into `sizes.json`).
- HaGRID hands are shot from a distance at varied angles, not a selfie camera held at arm's length; the app's real
  recall may differ. The look-alike grouping is a judgement call (issue #32 discusses it).
- Face poses are not covered here: see [face-regression](face-regression.md).

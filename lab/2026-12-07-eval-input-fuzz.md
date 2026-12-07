# eval-input-fuzz: malformed annotation input to demo/eval-hagrid.js (master)

## Question
M1's AC-2/AC-3 make `eval-hagrid.js` the measuring stick. How does it behave on damaged or surprising annotation files:
does it fail loudly, skip and count, or silently mis-score? (check-gate-fuzz covered `--check` on PR #103, fetch-fuzz the fetcher; the parser was untested.)

## Method
`lab/eval-input-fuzz/fuzz.mjs <repo root>` calls the real `countFile`, `evaluateDir` and `main` with 40 crafted inputs: bad entries, labels/landmark
mismatches, bad points, odd directories. Output: `lab/eval-input-fuzz/output.txt`. Run on master (f3f422d).

## Results
**Loud (fine, but no file name in the message):** entry `null`, `labels` a string, a point that is `null` or `{x,y}` throw bare TypeErrors from
`h.map(([x,y])=>…)`; truncated JSON, an empty file and a UTF-8 BOM throw SyntaxError without naming the file; a stray typo file (`likes.json`) throws a clear "unknown class" error.

**Silent mis-scoring (the important one):** the skip rule is only `h.length === 21`. A 21-point hand whose coordinates are strings, `null`, `-Infinity`
or one-element arrays is *not skipped*. `handFeatures` drops it as invalid (`anyHand 0`), so it is predicted `none` and counted as a **miss**.
Proof: an all-(0,0) hand predicts `fist`; the same hand with `"0"` strings, or one `null` coord, is `{"none":1}`, `skipped=0`. The report's "hands skipped" line stays 0.
Real HaGRID is clean (skipped counts are the empty `[]` hands), so today's numbers are unaffected, but a changed landmark export would lower recall with no warning.

**Always exit 0 with nothing to measure:** an empty directory exits 0 and prints 34 MISSING classes with every recall `NaN`; a directory holding 1 of 40
class files exits 0 too (recall 0 for fist, NaN for the rest). Only `--check` can turn that into a failure, and check-gate-fuzz showed `--check` has its own vacuous passes. `--dir <file>` throws ENOTDIR, `--dir` with no value exits 1 with a misleading "no annotations in undefined".

**Prototype pollution:** a file named `__proto__.json` makes `conf[cls] ||= {}` return `Object.prototype`, which then gets `none: 1`
(`({}).none === 1` for the rest of the process). It needs a hostile file name in the data directory, so low severity, but a `Map` or `Object.create(null)` closes it.

**Benign:** `labels` shorter or longer than `hand_landmarks` is handled (extra landmarks ignored, missing ones skipped); 22-point and empty hands are skipped
and counted; a BOM-free `manifest.json` in the directory is read but harmless; 3-D points work; only labels equal to the file's class count, so mislabelled boxes are ignored.

## What the planner should do next
Filed as follow-up: harden the eval's input handling (validate each point as two finite numbers and skip-and-count otherwise; name the file in parse errors;
non-zero exit when any of the 34 class files is missing or n=0 for a mapped gesture; null-prototype conf). The first two lines are cheap and should be done before M3 swaps in other landmark sources.

Sources: this repo (`demo/eval-hagrid.js:77-91` countFile, `memes.js` validHand).

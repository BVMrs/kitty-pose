# Adversarial tests of `eval-hagrid.js --check` (PR #103): the gate passes vacuously in 10 of 37 cases

## Question
PR #103 (issue #98) adds `--check` with `demo/thresholds.json`. M3 will treat "exit 0" as proof that no threshold
regressed. Can the gate go green without checking anything? That happens with a hand-edit slip in the thresholds file, or a
partial or wrong dataset directory.

## Method
`lab/check-gate-fuzz/fuzz.mjs <PR checkout>` calls the PR's real `main()` in-process, with 37 mutated thresholds files, mutated
fixture dirs (the PR's own `test/fixtures/hagrid`) and CLI argument shapes. It records the exit code. The PR's 72 tests pass,
and none of these cases are in them. Output: `lab/check-gate-fuzz/output.txt`. Checked out at 098ff0e, removed afterwards.

## Results (exit 0 = gate green)
**Thresholds file (the file is trusted and unvalidated):**
- `{"decided": true}` alone prints `check ok: 0 class bounds + rate bounds met` and exits **0**. So does `"classes": {}` and
  `"classes": []`.
- `min_recall: null`, `[]` or `-1` exits 0 (coerced to 0 or below). `max_rate: 2` exits 0. Nothing checks the 0..1 range.
- A typo'd section (`no_gestures` for `no_gesture`) is silently ignored, exit 0. Bounding only `like` (dropping the other five
  mapped classes, `stop` included) exits 0. The stop recall of 0.10 is exactly the number the PR #95 review says is hidden.
- A class bound that is `null` (`"like": null`) and a thresholds file that is JSON `null` both **throw** a TypeError
  (uncaught, exit 1 by crash and not by the documented path). `like: 1` or a `min_recal` typo does fail, but the message is
  `min undefined`.
- Good: `decided: "true"` / `1` give exit 3, invalid or empty JSON gives 1, and a `dislike` bound gives 1.
- `split` and `dataset_sha256` in the file are never read (`grep` finds no use), so thresholds written for `test` pass on
  `--split val`, or on any other dir, with exit 0. The "tune on val, never edit after test" rule in `note` is not enforced.
  The `--thresholds` flag without `--check` is silently ignored.

**Data side:**
- `--dir` holding only `like.json`, with a bound on `like` only: exit 0. `evaluateDir` computes `missing` (class files absent)
  and `--check` never looks at it.
- Half the hands skipped for having too few landmarks: exit 0. The skip count is printed in the report and is not bounded. A
  detector failure that drops 90 % of hands would raise recall (survivor bias) and still pass.
- Good: empty dir, all hands skipped, no distinct-class files, no `no_gesture.json`: all fail with `n/a` (n=0), the right way.
  Labels that lie about the filename count zero hands.

## Planner: what to do next
Small hardening in #103 (about 30 lines plus tests), then the gate means something once the owner sets numbers:
1. Validate the thresholds file before use: `classes` must contain all 6 mapped classes (or an explicit `"skip"`), each
   `min_recall` a finite number in [0,1], each `max_rate` in [0,1], and unknown keys are an error. Wrap in try/catch, exit 1.
2. Fail when `r.missing` is non-empty and when `r.skipped / (n + skipped)` exceeds a bound (say 1 %, a `max_skipped` field).
3. Compare `t.split` with `--split` and `dataset_sha256` with the fetched pin, and fail on mismatch (exit 1).
4. Add table-driven tests from `fuzz.mjs` (the vacuous and throwing rows).

Follow-up filed in `.agent-work/followups.json`.

PR-FINDING #103: `--check` passes vacuously: `{"decided":true}` alone, `"classes":{}`, `min_recall: null/-1`, `max_rate: 2`, a typo'd section or a dropped class (stop) all exit 0; a `null` class bound or `null` file throws; missing class files, a high skip rate and a `split`/`dataset_sha256` mismatch are not checked (lab/2026-12-07-check-gate-fuzz.md).

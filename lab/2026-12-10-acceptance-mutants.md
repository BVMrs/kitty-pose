# acceptance-mutants: does `demo/acceptance.sh` catch a broken M1?

**Question.** `acceptance.sh` is the executable definition of M1 done. If someone breaks the eval, the gate or the docs, does
it say FAIL? (PR "acceptance.sh: AC-4 cannot pass on the runner ... AC-2 and AC-5 are word greps" predicts weak spots;
this measures them.)

**Method.** `lab/acceptance-mutants/run.sh` makes a detached worktree of HEAD (f456485), applies ONE defect, runs the real
`bash demo/acceptance.sh` (real HaGRID test cache, 13 s per run), and prints PASS/FAIL per AC. 13 mutants.
Baseline: 5/5 PASS.

**Results** (only the ACs that should have failed matter; "caught" = at least one AC fails *for the right reason*).

| mutant | AC-2 | AC-3 | AC-4 | AC-5 | caught? |
|---|---|---|---|---|---|
| eval replaced by `console.log("thumbsUp shaka fist pointing openPalm false")` | PASS | PASS | FAIL | PASS | only by `npm test` (eval-hagrid.test.js), not by AC-2/3 |
| `--check` exits 0 even on regression (`process.exit(1)`→`0`) | PASS | **PASS** | PASS | PASS | **no, 5/5 green** |
| thresholds.json `decided:false` | PASS | **PASS** | FAIL | PASS | only by npm test; `--check` ignores `decided` and prints "ok" |
| thresholds.json deleted | PASS | FAIL | FAIL | PASS | yes |
| thresholds.json all zeros (tighter than baseline) | PASS | FAIL | FAIL | PASS | yes (zeros demand 0 false triggers) |
| fist rule broken (`curled === 5`) | PASS | FAIL | FAIL | PASS | yes |
| thumbs-up height const +10 % | PASS | FAIL | PASS | PASS | yes, by AC-3 (npm test does not notice) |
| thumbs-up height const +30 % | PASS | FAIL | PASS | PASS | yes, by AC-3 only |
| DEMO.md replaced by an HTML comment containing the 4 greped words | PASS | PASS | PASS | **PASS** | **no, 5/5 green** |
| `app.js` edited | PASS | PASS | FAIL | PASS | yes |
| a photo in `assets/` edited | PASS | PASS | FAIL | PASS | yes |
| `sw.js` SHELL names a missing file | PASS | PASS | FAIL | PASS | yes (npm test) |

Reading it:
- **2 of 13 defects give 5/5 PASS**: a `--check` that can never fail, and a DEMO.md with no content. AC-3 tests only the
  *passing* direction ("0 at the baseline"); the "exits non-zero below thresholds" half of its own description is never
  exercised. AC-2 and AC-5 are word greps (confirmed).
- **AC-2 never catches anything on its own.** The fake eval passes it; the only reason that mutant is caught is
  AC-4's `npm test`. A realistic regression that prints the right words but wrong numbers (or NaN, see eval-input-fuzz)
  is caught only if a unit test happens to pin it.
- AC-3 is the strongest check: it catches every real behaviour mutant above, including a +10 % thumb constant that
  `npm test` misses entirely (consistent with `mutation`, `gate-aspect`).
- `decided:false` is ignored by `--check` (it prints `check: ok`), so "gate disabled by the owner flag" and "gate
  enabled" are indistinguishable.
- Mutants are uncommitted worktree edits; AC-4's diff against master therefore sees `app.js`/`assets/` edits. A
  *committed* edit on a branch is seen as well (diff against the base ref), but see the AC-4 PR for the runner problem
  (no `origin/master` ref in CI shallow clones).

**What the planner should do next** (fits into the existing acceptance.sh PR; no new design needed):
1. AC-3: add the negative half. Run `--check` against a temp thresholds file with one recall bumped +0.2 (e.g.
   `--check "$OUT/strict.json"`) and require exit 1 with a `FAIL` line; and require exit 0 on the real file.
2. AC-2: require a number, not a word: e.g. `eval-hagrid.js --json` and assert 5 gestures each with n>0, recall in [0,1],
   plus the false-trigger fields.
3. AC-5: grep the commands inside a fenced code block (`sed -n '/^```/,/^```/p'`), not anywhere in the file.
4. Decide what `decided:false` means in `--check` (refuse to run? warn?). Today it silently passes.
5. Keep `lab/acceptance-mutants/run.sh` as a meta-test: after changing acceptance.sh, every mutant above except
   the 2 known-green ones must stay caught, and those 2 must turn red.

Limits: browser-free, one machine; mutants are single-line edits; AC-1 (fetch) used the warm cache, so its mutants
(network, checksum) are not covered here (see fetch-fuzz).

PR-FINDING #acceptance.sh: with a `--check` that never fails, or a DEMO.md reduced to a comment holding the greped words, `bash demo/acceptance.sh` still prints PASS for all five criteria (lab/acceptance-mutants).

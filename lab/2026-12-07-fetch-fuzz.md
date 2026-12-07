# fetch-fuzz: adversarial tests of `demo/fetch-hagrid.mjs` (AC-1)

## Question
M1 AC-1 says the fetch script downloads the test annotations, verifies a pinned sha256 and leaves the tree clean. The
existing `test/fetch-hagrid.test.js` covers the happy path, a tamper, a mismatch and a server without Range. What does
the script do with hostile or broken input, and with a `--dest` the user got wrong?

## Method
`lab/fetch-fuzz/fuzz.mjs <repo root>` starts a local HTTP server with Range support and serves hand-built zips. It
calls the real `fetchHagrid()` in scratch dirs, with 14 cases and 16 verdicts. Run against master
(`output.txt`) and against the PR #98 branch (`output-pr98.txt`), which rewrites the install step to add a `val` split.
No network or dataset needed; about 10 s.

## Results (master: 7 BUG, 7 ok, 2 info; PR #98: 4 BUG)

| # | Case | master | PR #98 |
|---|------|--------|--------|
| 1 | `--dest` is an existing dir with unrelated files | **all deleted** (`rmSync(dest)` after a successful fetch) | kept |
| 2 | `--dest .` and `--dest ""` (resolve to cwd) | **cwd wiped and replaced** | kept |
| 3 | one worker throws (bad CRC) while others are writing | **leaks `<dest>.part-<pid>`**: `finally` removes the tmp dir, the other workers keep going and `mkdirSync` recreates it | same |
| 4 | deflate bomb: header says 10 B, stream inflates to 400 MB | rejected, but only after `inflateRawSync` allocated it: **rss +809 MB** | same |
| 5 | `--expect` in upper-case hex | **rejects a correct pin** with "upstream data changed or corrupt" (string `===`) | same |
| 6 | extra unlisted file in the cache dir | **treated as "up to date"**; `eval-hagrid.js` does `readdirSync(dir).filter(.json)` so it would score the extra file | same |
| 7 | duplicate entry names, `../`-style names, truncated SHA256SUMS, HEAD length too big, 206 body shifted by 1 byte, upstream changed with same pin | handled (error, re-fetch, or previous cache kept) | same |

Info only: `verifyDir` reads whatever path SHA256SUMS lists, including `../x` (the cache is local, so low risk); a
0-byte JSON entry is accepted with `--no-verify`.

### What matters
- **#1/#2 is the one that can hurt.** `--dest` is documented as "the cache dir", but nothing checks that the target is
  ours. `node demo/fetch-hagrid.mjs --dest .` from a checkout (or an unset variable expanding to `--dest ""`) deletes
  the working directory after a 106 MB download. Reproduced only in scratch dirs. PR #98 fixes it as a side effect
  (it now replaces only `<dest>/annotations/<split>`), so this is not a request to change #98, just a reason to keep
  that behaviour and pin it with a test.
- #3 and #6 are small: a stray `.part-<pid>` dir next to the cache after a failed run, and a stale file inflating a
  class count. #6 matters once `--split val` shares a dir with `test` (same `annotations/` tree).
- #4 is not exploitable against the pinned URL (the pin and CRC reject the data afterwards) but the OOM would hit
  first on a 3.5 GB laptop with a hostile `--url`; `inflateRawSync(comp, { maxOutputLength: e.size })` fixes it.
- #5 is a UX trap: the error blames upstream for a typo in case.

## What the planner should do next
1. Keep PR #98's "replace only this split" install and add a test to it: `--dest` pointing at a non-empty dir
   with `precious.txt` and at `.` must leave them alone (`lab/fetch-fuzz/fuzz.mjs` cases 1 and 2 are the template).
2. File one follow-up (below) for #3/#4/#5/#6: await all workers before cleanup, `maxOutputLength`,
   lower-case `--expect`, and make `verifyDir` (or eval) fail on files not listed in SHA256SUMS.
3. No change to acceptance AC-1 itself: its sha pin and "no data files in git status" hold (cache lives under $HOME).

PR-FINDING #98: extra files in the cache dir are reported "up to date" by `verifyDir`, while `eval-hagrid.js` reads every `*.json` in the dir; with test and val under one `annotations/` tree this is a path to scoring stale files (no regression vs master; the install bug on master, which wiped any `--dest`, is fixed by #98).

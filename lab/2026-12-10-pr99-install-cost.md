# What does the self-host PR's service worker cost the user on first visit, on every deploy, and on a flaky link?

## Question
The open PR "Self-host MediaPipe, models and fonts" (branch `claude/issue-99-…`) moves 31 MB of vendor files into the repo and
precaches all of them with one atomic `cache.addAll` under the same cache name `V` as the app shell. Master's `sw.js` instead
reuses copies from older caches. What does the new design cost in bytes, and does it break any property master had?

## Method
`lab/pr99-install-cost/sim.mjs` loads the REAL `sw.js` of master and of the PR (`git show` into `.agent-work/`) in a `vm` against a
fake Cache API / fetch that counts bytes (same harness idea as `offline-sw`). Three scenarios: (A) first install; (B) a later
deploy that only bumps `V` (the SW's normal life: 8 `V` bumps in 5 weeks on master); (C) one big file's connection resets mid-install.
Transfer sizes: master = jsDelivr brotli wasm (2.0 MB, from `cold-start`) + raw `.task`; PR = what GitHub Pages sends. Pages
gzips `application/wasm` and JS (`content-encoding: gzip` on mozilla.github.io/pdf.js `.wasm`, checked today), not brotli: I gzip -6'd the PR's
wasm files: 2.87 MB each vs 2.0 MB brotli. `.task`/woff2 assumed raw (octet-stream compression on Pages NOT verified; gzip would save
~25 % of the hand model at most: 5.8 vs 7.8 MB). The fake network has no HTTP cache, so (B) is the worst case.
No browser; this models the SW code, not Safari.

## Results (MB over the wire, SW-initiated)
| | master | PR as written | PR with split cache (below) |
|---|---|---|---|
| A first install | 13.7 (32 req) | **17.6** (35 req) | 17.6 |
| B deploy that bumps `V` (returning user) | **0.1** | **17.6** | 0.1 |
| storage peak during that update | 27.5 | **35.3** | 17.7 |
| C hand-model fetch resets mid-install | installs, 4 MB cached, 9.8 MB wasted | **install rejects, nothing cached, 13.6 MB wasted** | rejects but the files fetched so far stay cached |

- A: +28 %. 2.87 MB is the no-SIMD wasm that a 2024 iPhone never requests (the PR precaches both because it dropped master's SIMD probe),
  and gzip wasm is 0.86 MB/each bigger than jsDelivr's brotli. Page requests made before the SW controls the page are the same URLs and
  are *additional* on both designs (up to 2x on a cold HTTP cache); that is unchanged and not counted here.
- B is the structural problem: `V` is the single cache name, `activate` deletes every other name, and the PR removed master's
  `caches.match(url)` reuse. Any deploy that bumps `V` (an `app.js` fix, a caption) re-downloads all 17.6 MB per user. At master's
  8 bumps in 5 weeks that is up to ~140 MB per weekly user vs ~1 MB today. Chrome may answer some of it with 304 revalidations from
  the HTTP cache (Pages sends `max-age=600` + ETag); Safari behaviour unverified, so treat 17.6 as a ceiling, 0.1 as the floor.
- C: with `addAll`, the 28-file install is all-or-nothing, so one reset on 10 MB discards the whole attempt, and the next visit
  re-tries from zero. Master tolerated it (`allSettled`). Failure is graceful (the page works online, no SW), but offline never arrives
  on a flaky link, and each retry burns data.
- Prototype fix (`lab/pr99-install-cost/sw-split.js`, ~6 changed lines of the PR's `sw.js`): vendor files go in a second cache `VV`
  (`kitty-vendor-1`), filled one file at a time only if missing; `V` stays for the shell; `activate` keeps both. Output
  `output-split.txt`: B drops 17.6 → 0.1 MB, update peak 35.3 → 17.7 MB, fetched vendor files survive a reset. `VV` is renamed only
  when a vendor file changes, as `vendor/README.md` already says to do for `V`.

## Other notes on the PR (not measured)
- Repo grows 0.9 MB → 32 MB of binaries; every vendor bump adds another 10-30 MB to git history forever (clones, CI checkout).
- `vendor.test.js` checks hashes but not that the nosimd variants are needed; dropping them (or lazy-caching the one actually
  requested at runtime) saves 2.9 MB/install, at the price of an offline failure on a no-SIMD device that never visited online.
- WebKit deletes script-writable storage (Cache API) after 7 days without user interaction for non-installed sites; an installed
  home-screen app is exempt. So the 17.6 MB precache can be re-paid by Safari-tab users even without a deploy.

## What the planner should do next
- Comment on the self-host PR: keep it, but put `vendor/` in its own cache name, precache files individually (skip present ones),
  decide whether the nosimd variant is precached. Add a `sw.test.js` case "V bump does not refetch vendor files".
- Owner call: first-visit +4 MB (gzip vs brotli) is the price of "no third party contacted"; brotli-precompressed files are impossible on
  Pages, so the only lever is the model/wasm choice.

PR-FINDING #99: sw.js keeps vendor files in the same cache as the shell and uses atomic addAll, so every `V` bump re-downloads 17.6 MB per returning user (master: 0.1 MB), the update peaks at 35 MB of storage, and one failed vendor fetch discards the whole install; a separate vendor cache name fixes all three (prototype in lab/pr99-install-cost/sw-split.js).

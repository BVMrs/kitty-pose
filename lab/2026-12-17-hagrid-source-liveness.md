# HaGRID annotation source: still live, byte-reproducible, but a single host and not exercised by CI

Date: 2026-12-17. Track: (c)/(d) prior art + availability check of M1's only external data dependency.

## Question
M1 (AC-1) depends on one URL on a Sber (Moscow) object store. Does it still serve the pinned bytes, does the Range
strategy still work from here, and is there any fallback if the host goes away or is unreachable?

## Method
- `curl -I`, explicit and suffix Range probes on `HAGRID_V2_URL` from `demo/fetch-hagrid.mjs`.
- A fresh `node demo/fetch-hagrid.mjs --dest <empty scratch dir>` (no cache), then `sha256sum SHA256SUMS` against
  `PINNED_SHA256` and `diff -rq` against the long-lived cache.
- Read `.github/workflows/test.yml`/`package.json` for where the fetch/eval runs; searched for mirrors.

## Results
- Host live on 2026-12-17: HTTP 200, `Accept-Ranges: bytes`, Content-Length 719,041,314, Last-Modified 2024-09-24
  (object unchanged for ~15 months). Both `bytes=a-b` and `bytes=-22` give 206 with a correct Content-Range.
- Fresh fetch: 105,072,185 bytes, 34 files, **10.6 s** from this machine; manifest sha256 =
  `5ce00cd2...6012` = the pin; the extracted test files are identical to the cache (`diff -rq` only reports the
  extra `val/` dir in the cache). So AC-1 reproduces today, from scratch, with no retries.
- CI never fetches or evals HaGRID: `test.yml` runs `npm test` plus browser checks (MediaPipe/models from the CDN
  per its own comment); nothing mentions `fetch-hagrid`/`eval-hagrid`. So the M1 numbers and the `--check` gate are
  only protected when someone runs them by hand; a threshold change that breaks recall passes CI.
- Mirrors: no official one. README links everything to the same sbercloud host (annotations, 512px set, models);
  GitVerse has a README mirror only. HF has `Vincent-luo/hagrid-mediapipe-hands` (landmarks; v1 or v2 not stated) and
  `QFun/MANUS-HaGRID` (v2 config, landmarks not shown in listing). Neither verified (not downloaded), and neither would
  match our pinned checksum.

## Recommendation / what the planner should do next
1. No action on AC-1: it works and is pinned. Keep the pin; a mismatch already fails loudly.
2. Decide whether M1's gate should run in CI. Cost: 105 MB per run (10.6 s here), or `actions/cache` keyed on the
   pin so it is fetched once. This is the only thing that makes "M1 numbers are the regression gate for M3" true.
   Needs an owner call because it adds a third-party network dependency to CI (a flake source); a
   soft-fail "data unreachable -> skip with ::warning::" like the browser-check retry annotation is a reasonable middle.
3. Optional resilience: add a documented `--url` fallback in docs/DEMO.md (the flag exists) and, if the owner wants,
   a mirror of the 34 test files as a GitHub release asset. Licence of the data is CC BY-SA variant, so check
   redistribution terms before doing that. Not recommended unless the host disappears.

Sources: https://github.com/hukenovs/hagrid ; https://arxiv.org/abs/2412.01508 ;
https://huggingface.co/datasets/Vincent-luo/hagrid-mediapipe-hands ; https://huggingface.co/datasets/QFun/MANUS-HaGRID

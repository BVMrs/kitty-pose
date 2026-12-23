# deploy-real: what one deploy costs a returning user, in a real browser

## Question
`http-cache-sw` (a model: a deploy is invisible for up to 10 minutes) and `pr99-install-cost` (a fake Cache API: every
`V` bump re-downloads the vendored files) were never run in a browser. Do they hold in Chromium against a server that
behaves like the live host, and which `sw.js` change fixes both?

## Method
- Live headers (read-only HEAD, 2026-12-23, 7 files): `max-age=600`; ETag is `"<mtime hex>-<size hex>"`; every file has
  `Last-Modified` 12-22 15:08:39-41, about a minute after master's last commit (b5039de), including the vendored
  wasm/model files that last changed on 12-12. So the host **restamps every file on every deploy**, changed or not.
- `lab/deploy-real/run.mjs`: the real app (`?cpu`) and real `sw.js` in headless Chromium 149, served from a temp copy
  by a local server with those headers, gzip and 304s. Visit twice, deploy (`app.js` gets a new marker; optionally bump
  `V`), visit twice more. "Within" = right after the deploy with `max-age=600`; "after" = the freshness window has
  passed (compressed to 5 s). Bytes are response bodies the server sent, including `sw.js` update checks.
- `UPGRADE=1`: master's `sw.js` installed first, the fix arrives with the deploy (the path real users take).
  `STABLE=1`: control with content-hash ETags.

    CHROMIUM=... node lab/deploy-real/run.mjs > lab/deploy-real/results.json    # also UPGRADE=1 ..., STABLE=1 ... master

## Results
First install: 15.59 MB, of which 15.12 MB is `vendor/`.

| `sw.js` | deploy | visit 1 after deploy runs / downloads | visit 2 runs |
|---|---|---|---|
| master | no bump, within | old / 0 MB | old |
| master | no bump, after | new / 0.47 MB | new |
| master | bump, within | old / 0 MB; **the new `kitty-v10` cache holds the old `app.js`** | old |
| master | bump, after | new / **15.59 MB** | new |
| nocache | no bump, within or after | new / 0.47 MB | new |
| nocache | bump, within or after | new / **15.59 MB** | new |
| vendorcache | no bump, within or after | new / 0.47 MB | new |
| vendorcache | bump, within or after | new / 0.47 MB | new |

Upgrade from master's worker (bump):

| deploy ships | when | visit 1 runs / downloads | visit 2 runs |
|---|---|---|---|
| nocache | within | old / 15.59 MB | new |
| nocache | after | new / 15.59 MB | new |
| vendorcache | within | old / 0.47 MB | new |
| vendorcache | after | new / 0.47 MB | new |

- `nocache` = `{cache: "no-cache"}` on the install and network-first fetches. It fixes staleness, **not** the cost.
- `vendorcache` = `nocache` plus `vendor/` in its own cache (`kitty-vendor-1`) that survives `V` bumps, filled once
  by copying from the old cache. Patch: `lab/deploy-real/sw.vendorcache.patch`.
- Control (`STABLE=1`, master): bump after the window downloads 0.01 MB (58 x 304). The 15 MB cost comes from the
  host's restamping, which the app cannot change, so keeping the files in the Cache API is the fix available to us.
- `vendorcache` checks: `demo/offline-check.mjs` passes (35 cache entries, 37 of 37 responses from the worker, 5 frames
  offline). `npm test` on master's tests: 7 of 84 fail because the fake lacks `Request` and `cache.add`
  (`sw.test.stubs.patch` adds both); then 82/84. The remaining 2 assert that `vendor/` is in the `V` cache and that
  `activate` deletes every other cache; they need rewriting for the second cache.

## Limits
- Chromium only; Safari's HTTP cache and worker update timing are not measured.
- The server imitates headers sampled once. Gzip is Node's, so bytes differ slightly from the live host's.
- "Visit" waits until the worker is quiet. Closing the page mid-install was not tested.
- The patch is a prototype. A change under `vendor/` must rename `kitty-vendor-1`; nothing enforces that yet. Without
  a test tying the name to the hashes in `vendor/README.md`, users would keep stale vendor files indefinitely. That is
  a worse failure than the 15 MB it saves, so do not ship the split without the test.

## Sources
`sw.js` on b5039de; `lab/2026-12-19-http-cache-sw.md`; `lab/2026-12-10-pr99-install-cost.md`; live response headers of
the public site.

## What the planner should do next
1. Take both changes as one issue (filed in followups.json), with the vendor-name test as a required criterion.
2. Until then: check a deploy on a phone only after 10 minutes, and bump `V` only when needed (each bump costs every
   returning user about 15.6 MB).

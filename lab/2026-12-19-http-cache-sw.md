# http-cache-sw: "network-first" sw.js sits behind a 10-minute HTTP cache

## Question
`sw.js` serves own files network-first and its comments say "updates land". But `fetch(req)` inside the worker
uses the default cache mode, so it goes through the browser HTTP cache first. What does the live host's
`Cache-Control` do to that, and to the install-time `cache.addAll(SHELL)` after a `V` bump? (Follow-up to
`mixed-deploy`, which looked only at module interfaces, and `cold-start`, which looked only at the models.)

## Method
- `lab/http-cache-sw/headers.mjs`: read-only HEAD on every path `sw.js` precaches (35: 9 own files, 17 photos,
  9 vendored), on the public site. Output: `headers-output.txt`.
- `lab/http-cache-sw/sim.mjs`: a model of the HTTP cache (entry fetched at `a` is served with no network request while
  `now - a < 600 s`; a hit does not refresh `a`), run for a user who opens the app at exponential random gaps, with one
  deploy. Output: `sim-output.txt`. I did **not** run a browser (none on this box), so the HTTP-cache behaviour is the
  spec's (RFC 9111 heuristics and `max-age`), not observed. Chrome/Safari reload paths can differ; see caveats.

## Results
- **All 35 files are `cache-control: max-age=600`** (every one has an ETag and Last-Modified). So for 10 minutes after
  a file was last fetched, the worker's "network" request never reaches the network.
- Share of the **first visit after a deploy** that still runs the old code (mean gap between a user's visits):
  2 min 66.9 %, 5 min 37.9 %, 10 min 18.3 %, 30 min 3.7 %, 1 h 1.1 %, 1 day 0.0 %. When old, the new code arrives
  about 205-255 s later on average (up to 600 s).
- **A `V` bump does not fix it inside the window.** The new worker's install `addAll` also reads the HTTP cache, so a
  `kitty-v10` cache can be filled with the bytes of v9. Network-first then corrects it only after the 600 s expire.
- **The person most exposed is the owner (or a reviewer) checking a fix on a phone right after merging**: load, merge,
  reload within 10 minutes shows the old code and a populated new-version cache. A fix looks like it failed.
- Casual users (revisit after hours or days) are essentially unaffected; this is a developer-loop and
  "we shipped a hotfix" problem, not a correctness bug. Module skew is bounded by the same window: files fetched
  within seconds of each other expire within seconds of each other, so a mixed old/new set needs a partial refresh.

## Caveats
Model, not a browser. `sw.js` itself is revalidated by the browser's update check (not subject to this), and a hard
reload or devtools "disable cache" bypasses the HTTP cache. GitHub Pages sets `max-age=600` today; that is a platform
default that could change.

## What the planner should do next
1. One-line, test-visible fix in `sw.js`: `fetch(req, { cache: "no-cache" })` in `networkFirst` (revalidate with the
   ETag: a 304 is tiny, the 3 s timeout fallback is unchanged) and `caches.open(V).then(c => c.addAll(SHELL.map(u =>
   new Request(u, { cache: "reload" })))` for the install. Own files only; `/vendor/` is hash-pinned and cache-first.
   Cost: ~26 tiny conditional requests per load (the same 26 that network-first already intends to make).
2. Until then, document in CONTRIBUTING: after a deploy, verify on a phone only after 10 minutes or with a fresh
   tab/clear site data, and bump `V` anyway.
3. A browser check would settle the caveat: headless Chromium against a local server sending `max-age=600`, load, change
   a file, reload, read the served bytes. Add to M2 if that milestone gets a harness.

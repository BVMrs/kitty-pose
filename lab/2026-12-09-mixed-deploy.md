# mixed-deploy: can sw.js serve a new app.js with an old memes.js?

## Question
`sw.js` serves own files network-first, but per request: if a fetch takes more than `NET_TIMEOUT_MS` (3 s) it
answers from the cache instead (`sw.js` `networkFirst`). `app.js` pulls in `memes.js`, `cats.js` and `crop.js` as
ES modules, and each is a separate request. On a slow or stalling network after a deploy, one file can come from the
new release and another from the cached old one. Would the pair still link, and has any past commit been
unsafe to mix?

## Method
`lab/mixed-deploy/iface.mjs` walks every commit in the repo history (`git log --all`) that touched `app.js`,
`memes.js`, `cats.js` or `crop.js`. For each one it takes the parent's and the commit's versions of the four modules
and parses `import {…} from "./x.js"` and `export …`. It checks both mixes:
- new importer with old dependency (a name missing from the old exports is a link error and a blank page);
- old importer with new dependency (a name removed from the new exports).

It also records whether `sw.js` `V` was bumped. This is static analysis of names only. It does not model
semantic skew, and I did not run a browser or the real `sw.js` for it.

## Results
`node lab/mixed-deploy/iface.mjs .` on 30 module-changing commits:
- **27 link in both mixes.** 3 do not: `40e2657`, `f7b3408` and `0086eef` (the first photo/gesture release and the
  early rewrites). A new `app.js` with the old `memes.js` lacks `faceFeatures` or `createChooser`. All three predate
  the current API, and none touched the interface since. The last 27 commits changed no import or export names.
- **V was bumped in only 14 of 30** commits. 16 shipped new code under the old cache name (e.g. `052839b`, the
  aspect fix to `handFeatures`, changed `app.js` and `memes.js` and left `kitty-v7`). Network-first is what made
  those updates land at all, so the 3 s fallback is the only path to a mixed load.
- **Semantic skew is the more likely harm than a link error.** `052839b` added `handFeatures(…, aspect = 1)`.
  New `memes.js` with old `app.js` (no aspect passed) gives the pre-fix behaviour, and the reverse ignores the
  extra argument, so that one was harmless. The same shape with a changed default or a renamed argument would not be.

Exposure is not measured. A mixed load needs a stall that starts after `app.js` has arrived fresh and then holds the
module fetches for more than 3 s. I did not estimate how often that happens, and I would not guess a rate.

## What the planner should do next
1. Do not treat this as a bug today: no past commit since the API settled would have broken, and the
   exposure is a rare network event right after a deploy.
2. Cheap guard if wanted: add a test, e.g. in `test/sw.test.js`, that fails when an `import {…}` name in
   `app.js` is not in the exports of its dependency. This is the same check as `iface.mjs`, and it catches rename
   mistakes during a refactor.
3. If the owner ever renames an export: bump `V` in the same commit and avoid the mix by serving module requests
   (`request.destination === "script"`) from one cache generation. Alternatively version the imports
   (`./memes.js?v=8`), so a stale copy can never match a new importer.
4. Rule for DEMO.md or CONTRIBUTING: any change to `handFeatures`/`faceFeatures`/`createChooser` arguments must
   stay backward compatible for one release (defaulted new parameters, as in #36).

Negative result: no live defect found.

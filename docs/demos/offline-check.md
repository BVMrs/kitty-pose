# Offline after one visit (`demo/offline-check.mjs`)

## What it does and why
Question: after the user has opened the app once with a network, does it start and detect poses with **no**
network at all (airplane mode, a tunnel)? The MediaPipe library, wasm and models come from CDNs, so a plain page
cache would not be enough. The check proves it in a real browser instead of trusting the service-worker code.

## Concepts implemented
- **Service Worker + Cache API** ([W3C Service Workers](https://www.w3.org/TR/service-workers/)). `sw.js`
  precaches at install the shell and meme photos (atomic) and, non-atomically (`Promise.allSettled`, so a CDN
  hiccup does not fail the install), the MediaPipe bundle, the wasm variant this browser will load, both `.task`
  models and the Latin font subsets. Own files are network-first with a 3 s timeout; only 2xx responses are cached.
- **Register late.** `app.js` registers the worker once the models have loaded, so the precache is served from the
  HTTP cache instead of downloading ~21 MB twice.
- **Storage persistence.** WebKit may evict the Cache API data of a site not on the Home Screen after 7 days of
  non-use. `app.js` calls `navigator.storage.persist()` and, in a browser tab, shows an "Add to Home Screen" hint.
- **The check:** headless Chromium (390×844 mobile viewport, `?cpu` delegate) visits once online, waits for the
  worker, restarts with the same profile, the local server stopped and every DNS lookup failing, reloads, starts the
  fake camera and waits for detections. Exit 1 unless frames are detected with nothing from the network.

## How to run it
```sh
nix-shell -p ffmpeg-headless chromium --run 'node demo/offline-check.mjs'   # ~35-70 s; or have chromium on PATH / $CHROMIUM
```
Option `--timeout S`. Needs Node 22, Chromium and network access for the one online visit (CDN downloads of
~21 MB). No GPU needed. It serves the repo from 127.0.0.1 itself.

## Sample results
Run 2026-11-29, commit `9ffefaa`, Chromium 149 headless, 3 CPU cores (whole run incl. the snap check: 1 m 10 s):

```
visit 1 (online): service worker activated after 3.4 s; cache kitty-v8: 34 entries, 8 external:
  cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs
  … wasm/vision_wasm_internal.js, vision_wasm_internal.wasm
  storage.googleapis.com/…/face_landmarker.task, …/hand_landmarker.task
  fonts.googleapis.com/css2?family=Anton&family=Inter…, 2 × fonts.gstatic.com woff2
visit 1: kitty pose: storage.persist() -> false (browser tab); Home Screen hint shown
visit 2 (offline): 5 frames detected after 6.6 s; 35 responses, 35 from the service worker, 0 from the network;
  0 failed loads; 0 page errors
OK: the app starts and detects offline after one visit
```
How to read it: the cache name `kitty-v8` and entry count change with each `V` bump in `sw.js`. "8 external" are the
CDN files that make offline possible. "35 of 35 from the service worker, 0 from the network" is the actual proof.
`persist() -> false` is normal for Chromium on a tab; the hint tells people to add the app to the Home Screen.

## Limits and next steps
- Chromium only. Safari on an iPhone (Home Screen app, airplane mode) is **not verified**; the manual steps are in
  [../DEMO.md](../DEMO.md) ("On the iPhone") and the result line there is still empty.
- Eviction after 7 days is documented by WebKit but not re-verified here.
- Any change to what the app loads offline needs a `V` bump in `sw.js` (see [CONTRIBUTING](../../CONTRIBUTING.md)).

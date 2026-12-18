# model-fail: one failed model load bricks the app until a page reload, and leaves the camera on

Date 2026-12-18. Track: robustness of `app.js` start-up (same fake-browser method as double-loop / track-ended).

## Question
If the model download or creation fails once (offline blip at page load, a 404, both delegates throwing), what state is the
app in, and can the user recover with the "Start the camera" button?

## Method
`lab/model-fail/fail.mjs` runs the real `app.js` (imports stripped, fake DOM/camera/fetch, stub landmarkers). The page-load
fetches fail N times, the user taps Start (tap 1), then the network is back and they tap again (tap 2). Pass `fixed` to run a
candidate patch. Outputs: `output.txt` (current), `output-fixed.txt` (patched).

## Results (current app.js)
| scenario | tap 1 | tap 2 (network back) |
|---|---|---|
| A: 2 model fetches fail at page load | intro + "Failed to fetch", **1 camera track still live** | same error, **0 detections, 0 new fetches**, track still live |
| C: still down at tap 1 | same | same |
| B: control, no failure | running | running (44 detections) |

Cause: `modelsReady` is a single promise created at module load. A rejection is cached forever, so every later
`await modelsReady` rethrows immediately; no fetch is ever retried (fetches stayed at 2). Second effect: the `catch` in
`start()` never stops the stream opened by `startCamera()`, so the camera light stays on behind the intro card while the app
says it failed. Both only clear on a reload. On a phone with a flaky first visit this is the exact path
(first-visit model download, 11.6 MB, before the service worker has cached anything; see offline-sw).

## Candidate fix (tested, ~6 lines)
Make loading a retryable function (`modelsReady = null` and `got = 0` on failure; `start()` calls `loadModels()`), and stop
the tracks and clear `video.srcObject` in `start()`'s catch. Result: A recovers on tap 1 (page-load failure is forgotten,
4 fetches total); C shows the error with **0 live tracks**, and tap 2 starts normally (44 → 22 detections in the
same window, running, 1 live track). Small nit seen: `#introErr` keeps its old text after a later success (hidden, harmless,
but clear it on success).

## Not covered
Real browsers: a failing `fetch` mid-stream (reader throws) takes the same rejection path but was not simulated;
`FilesetResolver` failing inside the same Promise.all is the same path. Unverified on iOS.

## Planner next
Filed as a follow-up: retryable model load + release camera on failed start, with a test using the harness pattern.

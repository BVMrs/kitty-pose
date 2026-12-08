# cold-start: how long until the first meme on a phone network?

**Question.** M2's smoke test and the self-host PR both touch the first-visit download, but nobody has put a number on it.
How many bytes does a cold first visit move, and how long does the app take to start detecting on realistic networks?

**Method.** `lab/cold-start/model.mjs` is a fluid model. Parallel streams share the bandwidth equally. A new host costs
3 RTT for DNS and TLS, and each request costs 1 RTT. `vision_bundle.mjs` must arrive before its wasm is requested.
Byte counts are measured: `curl -I` with `Accept-Encoding: br,gzip` against the exact URLs in `app.js`/`sw.js` on 2026-12-08.
The 0.6 s CPU time to compile the wasm and create both landmarkers is an **assumption, not measured**. The model has no
browser behind it, so it ignores TCP slow start, HTTP cache hits and the GPU delegate.

**Measured sizes (transfer bytes).**

| Asset | Bytes | Notes |
|---|---|---|
| face_landmarker.task | 3,758,596 | no `content-encoding`, so raw. `cache-control: max-age=3600` |
| hand_landmarker.task | 7,819,105 | raw, `max-age=3600`. This is 57 % of everything |
| vision_wasm_internal.wasm | 2,005,451 | brotli, immutable for 1 year |
| vision_bundle.mjs + wasm loader js | 33,801 + 45,305 | brotli |
| 17 meme photos | 451,071 | lazy, not in the critical path |

The critical path is about 13.7 MB, and the two models are 84 % of it. `app.js`'s `TOTAL = 3.76e6 + 7.82e6` matches the
real model sizes. The progress bar ignores the 2 MB wasm, which is fine because it downloads in parallel.

**Results (time until the detect loop starts, since `start()` awaits both models).**

| Profile | Downloads done | First detection | Face-only ready* |
|---|---|---|---|
| slow 3G 0.4 Mbps / 400 ms | 278 s | 278 s | 121 s |
| Lighthouse slow 4G 1.6 Mbps / 150 ms | 70 s | 70 s | 31 s |
| 4G 9 Mbps / 70 ms | 12.8 s | 13.4 s | 5.8 s |
| wifi 30 Mbps / 30 ms | 3.9 s | 4.5 s | 1.8 s |

\*Face-only is hypothetical: the hand model is loaded after the loop starts.

On a good 4G link the first visit is a 13 s wait, mostly the hand model: it finishes about 3.7 s after the face model and
about 6.6 s after the wasm. On Lighthouse's "slow 4G" it is over a minute. Loading the face model first would cut the wait
by 55 % on every profile, because the hand model is a bit more than half of the bytes. Face memes are 10 of the 22 memes.
Hand memes would start working later, after a second progress state. There is no way to shrink the hand model: Google
publishes only the float16 build, and an int8 build does not exist at that URL.

**What this does not show.** There is no browser here, so the real time-to-first-meme on an iPhone is unmeasured.
Neither is the repeat-visit case: `sw.test.js` and the offline-sw lab already showed that the SW caches nothing on
the first visit, so the second visit is the first that is fast.

**What the planner should do next.**
1. Add the M2 smoke assertion "time to first detection" with a throttled profile (CDP `Network.emulateNetworkConditions`,
   9 Mbps / 70 ms). The model predicts about 13 s, so use a budget of 20 s and tighten it once measured.
2. Treat "lazy hand model" as a design option for the owner. Starting the loop when the face model is ready saves 7 s
   on 4G. The cost is that hand gestures become available later, and `app.js` currently assumes `hand` is defined.
3. The self-host PR moves 13.7 MB onto GitHub Pages. Pages sets `content-encoding: gzip` for text but the .task files are
   already compressed binaries, so the model does not change. Keep `max-age` long and version the file names,
   because the CDN's `max-age=3600` means an HTTP revalidation every hour.

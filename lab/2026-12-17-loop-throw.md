# loop-throw: does one exception inside the frame loop freeze the app?

**Question.** `loop()` (`app.js:~108`) calls `face.detectForVideo`, `hand.detectForVideo`, `features`, `choose`, `drawOverlay` with no
try/catch, and reschedules itself only at the end (`requestVideoFrameCallback(loop)`). If any call throws once (WASM/GL error,
context loss on a backgrounded tab, a malformed result), is the next frame ever scheduled? Not covered by earlier notes
(double-loop, stall-ghost, camera-lifecycle look at *extra* or *late* loops, not a dead one).

**Method.** `lab/loop-throw/run.mjs` runs the real `app.js` (imports stubbed, as in `lab/camera-lifecycle`) against a fake camera
and stub landmarkers whose `detectForVideo` can throw. A fake `<video>` holds the pending `requestVideoFrameCallback`, and the
script fires it by hand. `node lab/loop-throw/run.mjs` tests master; `node lab/loop-throw/run.mjs fixed` wraps the per-frame work
in `try { ... } catch { console.warn }` (the reschedule line stays outside it).

**Results** (6 driven frames, then 6 more; "no-callback" = nothing was scheduled):

| fault | master | with try/catch |
|---|---|---|
| none (control) | 6/6 frames ok | 6/6 ok |
| hand detect throws once | frame 2 throws, then **no callback ever again** | 6/6 ok |
| face detect throws once | same, loop dead | 6/6 ok |
| hand throws once, then user hides and re-shows the app | dead until the visibility change, then 6/6 ok | 6/6 ok |
| hand throws every frame | dead after the first | 6/6 ok (keeps trying) |

So on master a single transient error freezes the cat on whatever meme was showing. The camera preview stays live, the status
pill is empty and nothing is logged beyond the browser's uncaught error. The only recovery is an app switch: the
`visibilitychange` handler sets `running = true` and calls `loop()` again (this was the only path that healed it). The user would
see "it stopped reacting" with no hint why.

**Caveats.** The stubs throw by construction; I did not find a real MediaPipe input that throws on a normal frame, and I did not
run a browser. How likely this is in the field is unknown. The cost of the guard is one try/catch. A throw on every frame would
retry at video frame rate and spam `console.warn`, so a real fix should log once (or rate-limit) and perhaps show a status.

**Planner should do.** Small maintenance item: wrap the body of `loop()` after the readiness check in try/catch, with the reschedule
unconditional, log the first error only, and add a test to the fake-camera harness (a thrower stub, then assert a callback is still
pending). Filed as a follow-up.

# start-recovery: can the app recover from a failed model download or a failed camera flip?

**Question.** `start()` awaits `modelsReady`, a promise created once at page load (`app.js:140-159`). `#flip` calls
`startCamera()` after stopping the old stream (`app.js:167`). What happens on the failure paths when the user retries?

**Method.** `lab/start-recovery/harness.mjs` runs the real `app.js` source (import lines removed and supplied as
parameters) in Node against a fake DOM, a fake `getUserMedia` that tracks each track's `live` state, a fake `fetch`
and fake MediaPipe classes. `node lab/start-recovery/run.mjs` prints the results below. No browser was used.

## Results

1. **Models fail once, so the page is dead until reload.**
   - Setup: the network is down at page load (a first visit on a flaky connection, or a CDN blip). The user taps
     "Start the camera", sees `⚠️ Failed to fetch`, the network returns, and they tap again.
   - Result: the second tap shows `⚠️ Failed to fetch` again. `modelsReady` is one rejected promise that nothing
     recreates, so retry can never succeed. Only a page reload recovers.
   - The camera stays on behind the error. After the first failed tap the stream's track is still `live=true`. In a
     browser that means the camera indicator stays lit while the intro screen shows an error. The second tap opens
     a new stream and stops the old one, but the page is still stuck.
2. **A failed flip leaves a frozen app with no message.**
   - Setup: the app is running and the user taps flip. `getUserMedia` rejects, for example a device with no rear
     camera, `OverconstrainedError`, or a camera busy in another app.
   - Result: the old track is already stopped (`live=false`) and `#flip`'s handler rejects unhandled.
     `#intro` stays hidden and no error text is shown. `running` stays true, so the loop keeps detecting on a dead
     video. The user sees a frozen picture. `facing` has also already been toggled, so the next tap tries the same
     failing camera again.

Both findings come from reading the code and running the real source with fakes. Browser behaviour for a stopped
track (frozen last frame or black) is unverified.

## What the planner should do next

- Make `modelsReady` a function (`loadModels()`) that clears its cached promise on failure, and have `start()`'s catch
  stop `stream`, so the camera light goes off on error.
- In `#flip`: try the new constraints first, and stop the old stream only after success. On failure restore `facing`
  and show a status message.
- Test: the M2 smoke test can block `storage.googleapis.com` once and assert that a second tap recovers. A unit test
  of the harness pattern can live next to `test/sw.test.js`.

Follow-ups are in `.agent-work/followups.json`.

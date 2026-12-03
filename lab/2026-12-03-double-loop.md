# double-loop: can an app switch leave two detection loops running?

## Question
`app.js` `visibilitychange` (l.278-281) sets `running=false` on hide, and on show sets `running=true; loop()`. `loop()` ends
by re-arming `requestVideoFrameCallback` (l.118). If a callback is still pending when the page comes back, the old chain
and the new `loop()` both run. Does that happen, and what does it cost? (Related: `chooser-fuzz` covers the stale-chooser
glitch on the same handler; this is a different defect in it.)

## Method
`lab/double-loop/run.mjs`: a model of the exact control flow of `loop()` and the handler (same `running` guard, same
`now !== lastTs` guard) on a fake 30 fps rVFC clock. Detector calls replaced by a counter. Two assumptions about the browser,
since no browser is available here: (A) rVFC callbacks are deferred, not cancelled, while the page is hidden; (B) they keep
firing while hidden (so the chain sees `running=false` and ends). Hide durations 10 ms, 50 ms and 5 s, 4 app switches each.

## Results (loop passes per video frame; 1.0 is correct)
| browser behaviour | hidden | after 0/1/2/3/4 switches | chains pending |
|---|---|---|---|
| A: callback paused while hidden | any (10 ms-5 s) | 0.97 / 1.93-1.95 / 2.92 / 3.9 / 4.9 | 5 |
| B: callbacks fire while hidden | 10-50 ms | 0.97 throughout in this run | 1 |
| B: callbacks fire while hidden | 5 s | 0.97 throughout | 1 |

- Under A every hide/show adds a permanent chain: 2x detector work after the first app switch, 5x after four. Both
  `detectForVideo` calls (face and hand) are repeated, and the `now !== lastTs` guard does not help because each chain
  runs at a different `performance.now()`. The chooser also gets `choose()` several times per frame, so its dwell/EMA
  timing (calibrated per-frame in `choose-dynamics`) speeds up.
- Under B only a hide shorter than one frame interval can double a chain (the window is hide-duration / 33 ms, here a
  10 ms hide missed it by phase). Rare.
- Which of A/B iOS Safari does is **unverified**. The HTML spec says rVFC callbacks run only when a new frame is
  presented, and a page in the background presents none, which is A; the app also disables the track rather than stopping it
  (`privacy-origins` note), so frames may still arrive and the picture is mixed.

## What the planner should do
- Fix is small and safe under either behaviour: keep a loop token or the rVFC handle (`cancelVideoFrameCallback`/
  `cancelAnimationFrame`) and cancel it on hide, or have the show handler start a loop only if none is armed. Combine with
  the chooser reset from `chooser-fuzz`.
- Test: M2's browser smoke run should switch visibility (`Page.setWebLifecycleState`/`document.hidden` override) twice and assert
  the detector call rate stays ~1 per frame; the model here gives the oracle (calls per frame <= 1.05).
- Follow-up filed.

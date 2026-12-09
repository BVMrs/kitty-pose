# camera-lifecycle: wake lock and camera interruption (2026-12-09)

## Question
After the user switches apps and comes back, does the running app still behave as it did before? Two lifecycle
gaps looked possible in `app.js`: the screen wake lock, and a camera that is taken away (phone call, another app).

## Method
Real `app.js` run in `lab/camera-lifecycle/harness.mjs`. It is the `start-recovery` harness plus a fake
`navigator.wakeLock` that follows the spec (the UA releases a screen wake lock when the document becomes hidden),
and it captures the `document` listeners. Scenario in `run.mjs`: tap Start, fire `visibilitychange` hidden, then
visible. Run with `node lab/camera-lifecycle/run.mjs`. Also grepped `app.js` for track `ended`/`mute` handling.

## Results
- Start requests the wake lock once (`app.js:187`). After hide then show, requests stay at 1 and the lock is not
  held. The visibility handler (`app.js:278-281`) re-enables the tracks and restarts the loop but never
  re-requests the lock. Output: `after start: requests 1 held true` / `after hide+show: requests 1 held false`.
  Effect: once the user has switched away and back, the screen dims and locks on the normal timeout while the
  camera is in use. The very first use is fine, so a short test session will not show it.
- `app.js` has no `ended`, `mute` or `unmute` handler on the video track (grep: no matches). If the OS takes the
  camera, the app keeps the loop going on a frozen frame (`video.readyState` stays >= 2) and keeps showing the last
  meme with no message. It never offers a restart. The browser behaviour is not run here: this is the app side
  only, and iOS interruption semantics are unverified.
- The wake-lock request is also issued only after the models finish loading. On a slow first visit (see
  cold-start, ~13-70 s) the screen can dim before the loop starts.

## Fix sketch (not applied)
Keep the sentinel in a variable; request the lock in a `requestWake()` helper called from start and from the
visible branch of the handler. Add `track.addEventListener("ended", ...)` that stops the loop and shows the intro
with a "camera was interrupted, tap to restart" message. `mute`/`unmute` on the track can show a status pill.

## Sources
None external. The wake-lock release rule is in the W3C Screen Wake Lock spec, "Handling document loss of visibility".

## Next
Planner: file as a small maintenance issue plus a test in the M2 smoke run (hide/show, assert the lock is
re-requested). Browser behaviour for camera interruption on iOS needs the owner's phone.

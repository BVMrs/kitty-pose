# hidden-start: hiding the page while Start is still pending leaves the camera track enabled

Date 2026-12-17. Code: `lab/hidden-start/hidden.mjs` (`node lab/hidden-start/hidden.mjs [fixed]`).

## Question
`visibilitychange` (app.js, end of file) disables `stream`'s tracks when the page hides and re-arms the loop on show
only `if (face && !running)`. `start()` (app.js) sets `running = true; loop()` without looking at `document.hidden`.
camera-lifecycle covered hide/show after the app is running. What if the user leaves the page *while Start is still
pending*, i.e. during the permission prompt (`getUserMedia`) or the model load (up to ~11 MB)?

## Method
The real `app.js` (imports stripped, same fake-DOM harness as flip-camera/loop-throw) with a fake `getUserMedia`
(60 ms for "prompt" cases), slow `FilesetResolver` (80 ms for "model load" cases), a `visibilitychange` listener the
harness fires, a wake lock that is only granted while visible, and a rVFC queue that is only drained while visible.
A second run applies a 2-line candidate fix. No real browser was used, so what a real Safari/Chrome does to a hidden
capture track is not measured here.

## Results (current code)
| scenario | camera track enabled | loop armed | wake lock |
|---|---|---|---|
| A visible throughout (control) | true | yes | 1 |
| B hidden during permission prompt, stays hidden | **true** | yes (`running` = true) | 0 |
| C hidden during model load, stays hidden | false (handler disabled it) | yes (`running` = true) | 0 |
| D hidden during model load, back before ready | true | yes | 1 |
| E hidden during prompt, back after ready | true | yes | **0** (never re-requested) |
| F hidden during prompt, never back | **true** | yes | 0 |

1. **B/F: the hide handler runs before `stream` exists** (`stream?.getTracks()` is a no-op), then `startCamera()`
   creates a fresh enabled track. Nothing disables it. The camera stays enabled behind a hidden page until the user
   returns. Browsers often mute capture of a background page themselves (my understanding of WebKit/Chrome, not tested
   here), so this is a hygiene gap rather than a proven privacy leak. The user-visible risk is the camera indicator
   staying on after they switched away.
2. **B/C/F: `running = true` while hidden.** The first `loop()` call runs synchronously (one detection pair on the
   first frame) and then arms rVFC. Harmless in practice (no frames are delivered while hidden), but it contradicts the
   invariant "hidden means running=false" that the show handler relies on. Together with the double-loop finding
   (lab/2026-12-17-double-loop.md) it is one more way to get `running` out of step with visibility.
3. **E: wake lock is never granted** when the user returns after Start finished in the background. Same root cause as
   camera-lifecycle's "wake lock requested once at start" (no re-request on show); here it fails on the very first
   request because the document is hidden.

## Candidate fix (tested; 2 lines, `fixed` branch of the script)
- In `start()`: `if (document.hidden) stream.getTracks().forEach(t => t.enabled = false); else { running = true; loop(); }`.
- In the show handler: `if (ready && !running)` instead of `if (face && !running)`, so the first show after a
  hidden start begins the loop.

With it, B/C/F end with a disabled track, no armed loop and 0 detections, and D/E/A are unchanged (12 detections, loop
armed on show). Re-requesting the wake lock on show would fix item 3 and camera-lifecycle's finding together.

## What the planner should do next
Low priority, bundle with the loop-throw / double-loop / flip-camera lifecycle fixes: all four are small edits in the
same ~30 lines of app.js, and a single `setRunning(bool)` helper that owns `running`, the tracks, the loop and the wake
lock would remove the whole class. Needs one real-device check (iOS Safari: leave the page during the permission
prompt, see whether the capture indicator stays on); I cannot run that here.

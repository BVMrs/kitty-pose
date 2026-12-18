# flip-camera: a failed or double-tapped camera flip leaves a dead video or a leaked live stream

Date 2026-12-17. Code: `lab/flip-camera/flip.mjs` (`node lab/flip-camera/flip.mjs [fixed]`).

## Question
`#flip` in `app.js` is `facing = toggle; if (running) await startCamera()`, and `startCamera()` stops the old tracks
before it asks for the new stream. Not covered by start-recovery, camera-lifecycle or loop-throw. What happens when
`getUserMedia` rejects, and when the button is tapped twice quickly?

## Method
The real `app.js` (imports stripped, same fake-DOM harness as loop-throw) with a fake `getUserMedia` that records every
stream and whether its tracks are still live. The harness taps Start, then flip, and reports the live streams, the
stream the `<video>` shows, the `facing` variable and the `mirror` body class. A second run patches `startCamera` and
the flip handler with the candidate fix below.

## Results (current code)
| scenario | live streams | video shows | facing var | mirror class | error |
|---|---|---|---|---|---|
| flip, rear camera works | environment | environment (live) | environment | false | none |
| flip, rear camera rejects | none | user, **stopped** | **environment** | **true** (front) | unhandled rejection, no message |
| double tap (flip, flip back), 5 ms gUM | **environment + user** | user | user | true | none |
| double tap, 40 ms gUM | **environment + user** | user | user | true | none |

1. **Rejected flip kills the camera.** The old stream is stopped first, so the video freezes on its last frame and
   the frame loop sees stale frames. `facing` is already `environment` while the mirror class still says front. The
   rejection is unhandled: no status text, no retry. The user has to reload and tap Start again. On a phone with both
   cameras, the realistic rejections are `NotReadableError` (camera busy, e.g. during a call) and `NotAllowedError`.
   `facingMode` is passed as an ideal constraint, so a laptop with one camera will not reject. I did not reproduce
   either error in a real browser.
2. **Double tap leaks a live camera.** Both calls stop the same old stream, then each opens its own. The first stream
   to resolve is overwritten in `stream` without being stopped. It keeps the camera light on and burns battery until
   the page closes. `visibilitychange` only disables `stream`'s tracks, so the leaked one is never disabled either. The
   outcome is the same at 5 ms and 40 ms.

## Candidate fix (tested, about 10 lines, in `flip.mjs` as the `fixed` branch)
Ask for the new stream first. Stop the old one and commit `facing` only on success. Give each call a sequence number,
so a call that was superseded stops its own stream. On failure keep the old camera running and show a status such as
"no back camera".

| scenario | live streams | video shows | mirror | status |
|---|---|---|---|---|
| rear rejects | user | user (live) | true | "no back camera" |
| double tap, both timings | environment only | environment (live) | false | none |

Under the fix the second tap of a quick double tap is a no-op: both taps request the same target, `environment`. A
user who tapped twice meaning "flip and back" ends on the rear camera.

## Next for the planner
- File a maintenance issue with the fix and a test: fake `getUserMedia` that rejects, then assert that one live
  stream remains and `facing` is unchanged. Add a double-tap test that asserts at most one live stream.
- Nothing here changes a PR. The owner's iPhone criterion (CHARTER section 3, point 5) says front camera only, so the
  flip button is outside it. The failure is still a dead screen with no message.

## Sources
`app.js` lines `startCamera` and the `#flip` handler at master 7b2ae31. MDN `getUserMedia` error names
(NotAllowedError, NotReadableError, OverconstrainedError), from memory, not re-fetched.

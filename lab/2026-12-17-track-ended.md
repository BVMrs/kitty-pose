# track-ended: nothing handles the camera track ending mid-session

## Question
If the camera stops while the app is running (iOS call or Siri taking the camera, another app grabbing it, USB unplug, OS revoking permission), what does the user see? `app.js` has no `ended`/`mute` listener on the track. Only `visibilitychange` and `#flip` touch the stream.

## Method
`lab/track-ended/ended.mjs` runs the real `app.js` (imports stripped, same fake-DOM harness as `lab/hidden-start`). The stub landmarkers count `detectForVideo` calls, and the fake track has `end()` that fires `ended`. The frame-callback model is that rVFC fires only while new frames are presented, so a frozen video never calls it (per the HTML spec). rAF fires every tick regardless. Two browser shapes: A has rVFC, B is the rAF-only fallback (app.js:118). `node lab/track-ended/ended.mjs [fixed]`. The candidate fix is one listener added in `start()`: on `ended`, set `running=false`, show `#intro` with "camera stopped" and re-enable Start.

## Results (output.txt / output-fixed.txt; 40 pump ticks after the track ends)
| browser shape | current app.js | with the listener |
|---|---|---|
| A rVFC | 0 detections, loop silently dead, intro still hidden, no message | intro back with "camera stopped", Start enabled |
| B rAF fallback | 80 detections (2 per tick: face+hand re-run on the frozen frame forever, battery drain), no message | same as A |

In both cases the user sees the last cat meme frozen and a still camera view, and has no way to restart except reloading. A snap also still works: `running` stays true, so it shares a frozen frame. The `visibilitychange` show path sets `track.enabled = true` on an ended track, which does nothing, and a restart needs a user gesture anyway.

## Caveats
Browser behaviour is simulated, not observed. Whether iOS Safari fires `ended` or only `mute` on an interruption is unverified. The desk-research note `2026-12-11-ios-pwa-prior-art.md` flags iOS interruptions as the top risk, so the same patch should also listen to `mute`/`unmute` (show "camera paused" while muted). That needs a real iPhone, which only the owner can supply (success criterion 5).

## What the planner should do next
File a small maintenance issue: handle `ended` (and `mute`) on the video track in `start()` and `startCamera()` (the flip path creates a new stream, so listeners must be re-attached there). Acceptance: a fake-camera test ends the track and sees the intro with a message and zero further `detectForVideo` calls. No PR was affected.

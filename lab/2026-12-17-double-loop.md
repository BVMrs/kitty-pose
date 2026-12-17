# double-loop: tab hide/show can leave several frame loops running

## Question
`app.js` hides: `running=false`; shows: `running=true; loop()`. `loop()` ends by queueing
`requestVideoFrameCallback(loop)`. If that callback is still queued while the page is hidden, does the return
start a SECOND loop next to the old one? (Companion to loop-throw, which found the same handler is the only restart path.)

## Method
`lab/double-loop/run.mjs`: the real `app.js` text run against a fake DOM/camera/models (same harness as
`lab/loop-throw`). The fake browser keeps every queued callback and, per video frame, fires all of them; it counts
loops fired and `detectForVideo` pairs per frame. Browsers do not run rVFC/rAF callbacks for a hidden document
(rendering is skipped), so the "callback survives the hidden period" case is the expected one; the case where it fires
once while hidden (and exits on `running=false`) is the control.

## Results (Node 22; `output.txt`, `output-fixed.txt`)
| scenario | loops / frame after return |
|---|---|
| hide+show, queued callback survives | **2** (2 face+2 hand detections per frame, forever) |
| hide+show, callback fired once while hidden | 1 |
| 5 quick hide+show cycles, callback survives | **6** (each cycle adds one; nothing removes them) |

Master's `now !== lastTs` guard does not help: each loop reads its own `performance.now()`. Cost: detection CPU
x2..xN, so heat and battery drain and a lower fps on a phone, and the overlay/chooser get fed N times per frame. Per
`lab/2026-11-23-frame-cost` the JS side is cheap, but the two MediaPipe `detectForVideo` calls are the real cost and
they multiply.

Candidate fix (tested in the `fixed` run): a generation counter, `function loop(g = ++gen) { if (!running || g !== gen) return; ...; rVFC(() => loop(g)) }`.
Stale callbacks exit on their first call: 1 detection pair per frame after the one transitional frame, also after 5 cycles.
(Alternative: keep the rVFC handle and `cancelVideoFrameCallback` it on hide.)

## Caveat
Modelled, not browser-verified: whether Chrome/Safari keep a queued rVFC callback across a hidden period (spec says
rendering steps are skipped, so I expect yes) was not run in a real browser. A headless-Chromium check that counts
`detectForVideo` calls per second before and after `visibilitychange` would settle it.

## What the planner should do
- File a small maintenance issue: generation token (or cancelVideoFrameCallback) in `loop`, combined with the
  try/catch from loop-throw (same function), plus a test using this harness.
- Verify in real Chromium (emulate hidden via CDP `Emulation.setFocusEmulationEnabled`/page visibility override) before merging.

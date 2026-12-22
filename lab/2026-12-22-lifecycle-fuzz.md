# lifecycle-fuzz: do the proposed app.js fixes still work when stacked together?

Date 2026-12-22. Code: `lab/lifecycle-fuzz/`.

## Question
Lab notes between 2026-12-09 and 2026-12-18 each propose a small fix to `app.js` start-up and lifecycle code, each tested
alone in a hand-written scenario. Several edit the same lines. Is the sum of them correct under arbitrary orderings of
taps, app switches, camera and model results?

## Method
`fuzz.mjs` runs the real `app.js` text against a fake DOM, camera and models. `getUserMedia` and the model load stay pending
until the fuzzer resolves or rejects them, so it chooses the interleaving. 11 events (tap Start, tap flip, hide, show,
camera ok/fail, models ok/fail, camera ends, one frame, one detector exception), random walks of 4-25 events, invariants
checked after every event and again after "everything succeeds and the user returns". Failing traces are shrunk by deletion.
Three variants, built by string edits in `patches.mjs`:
- **master**;
- **stacked**: the loop-throw, double-loop, hidden-start, track-ended, flip-camera, model-fail, delegate-leak and
  camera-lifecycle (wake re-request) fixes as those notes wrote them;
- **integrated**: one `sync()` that alone decides running / tracks enabled / wake lock, one `release()` that also cancels
  pending camera requests (`app.integrated.patch`, +48/-24 in `app.js`).

Run: `node lab/lifecycle-fuzz/fuzz.mjs 20000 1`, `node lab/lifecycle-fuzz/ablate.mjs`.

## Results (20,000 sequences; `output.txt`, seed 7 in `output-seed7.txt`)
| variant | sequences with a violation, seed 1 / seed 7 |
|---|---|
| master | 78.6 % / 78.3 % |
| stacked | 19.4 % / 19.7 % |
| integrated | 0 / 0 |

These rates describe the random event mix (failures and app switches are far more frequent than in real use). They are not
user-facing frequencies; what matters is which invariants break and the shortest trace.

**What the stacked fixes still miss** (shortest trace, seed 1):
| gap | trace | why |
|---|---|---|
| camera dies during model load, app stuck | Start > camera ok > camera ends | the `ended` listener is attached only after the models load |
| camera enabled while page hidden | Start > hide > camera ok | hidden-start checks `document.hidden` only after the models load |
| flip during model load does nothing to the camera, then the snap is mirrored wrongly | Start > camera ok > flip | **new, also on master** (below) |
| dead camera behind the intro | Start > camera ok > flip > camera ends (models already loaded) | a flip still pending when the camera stops opens a new stream under the intro |

The first two sit in the model-load window, which `lab/2026-12-08-cold-start.md` puts at many seconds on a first visit.

**New bug on master.** The intro is hidden as soon as the camera is on, so the flip button is usable while the models load.
`#flip` then changes `facing` but restarts the camera only `if (running)`, which is still false. The camera stays front,
`facing` says rear: `snap()` does not mirror the front-camera picture, and the next flip tap requests the camera that is
already showing. One-line cause, three-event trace, 75-102 of 20,000 random sequences reach the wrong snapshot.

**Is the fuzzer able to see the guards?** (`ablate.txt`, 5,000 sequences each) Removing any one of nine guards from the
integrated patch produces violations (2.9 % to 61 %). The first version of the invariants missed three removals: two were
blind spots (Start offered but never able to succeed; flip ignored during load), now checked; the third was a redundant
line, now deleted.

`npm test` passes 84/84 with the integrated patch applied to a copy of the tree. No test there exercises this code.

## Limits
Fake browser, no real one. rVFC only (no rAF fallback), `video.play()` resolves at once (real `play()` can reject when a
source is replaced or the page is hidden), `ended` is assumed to fire on interruption (iOS may only `mute`, unverified), and
only one detector exception at a time. Zero violations means none of these invariants in this model, not "no bugs". The
patch logs every failing frame; a real fix should log once. Camera error wording (camera-errors) and stall-ghost are not included.

## What the planner should do
File **one** issue for app lifecycle instead of one per lab note, start from `app.integrated.patch`, and turn `fuzz.mjs`
(fixed seed, a few thousand sequences, a few seconds) into `test/lifecycle.test.js`. Applying the notes' fixes one by one
would leave the four gaps above. Then check on a real phone: flip during first load, app switch during the permission prompt,
incoming call.

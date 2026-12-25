# egocentric-transfer: do the gesture rules hold on a second, independent hand video?

## Question
All M1/M3 evidence comes from HaGRID (third-person stills), and the M3 thumb patch was tuned on it. What do `handFeatures` and the
real chooser do on a labelled **video** from another source?

## Data
[travis-moore/egocentric-xr-hand-gestures](https://huggingface.co/datasets/travis-moore/egocentric-xr-hand-gestures), CC BY 4.0,
revision `f39772de`: 5,396 frames of 1920x1080 at ~30 fps, labelled by prompted time window, MediaPipe (0.10.33, video mode) and Apple
Vision landmarks. sha256 `8a0f4fed…ebfeb1` (mediapipe_keypoints.jsonl), `947ece28…bed7b5` (metadata.csv). Data is not committed.
**One wearer, one room, one session, camera on the wearer's glasses.** The app uses a front camera facing the user. This is a
transfer probe, not a recall estimate; thousands of frames are still one performance of each sign.

## Method (`lab/ego-xr/`)
`run.mjs` (-> `output.txt`): real `memes.js` and the M3 patch (via `m3-candidate/patch.mjs`) on the dataset's MediaPipe landmarks at
16:9; first 1.5 s of each step skipped, as the dataset does; whole video replayed through `createChooser` with a neutral face (there
is no face in the data). `run-model.mjs` + `page.html` (-> `model-output.txt`): the app's vendored hand model in headless Chromium
(CPU) on the call_me / point / three / open_palm frames. I viewed one frame each of rest, curl, move, open_palm, thumbs_down, point, call_me.

## Results
| label | hand found (dataset) | app rules say | chooser shows (% of scored time) |
|---|---|---|---|
| fist (one hand) | 100 % | fist 85, shaka 9 | fistbump 100 |
| thumbs_up | 100 % | thumbsUp 100 | thumbs 100 |
| open_palm (two hands) | 100 % | twoPalms 100 | wizard 100 (correct per README) |
| peace / rock | 100 % | none 98 / 100 | stare 100 (correct) |
| thumbs_down | 100 % | **fist 100** | **fistbump 98** |
| move (thumb + index out, pinch shape) | 100 % | pointing 94 | point 100 |
| rest / wave / pinch / curl (spread open hands) | 100 % | openPalm 91-100 | wizard 77-100 or stop |
| point | **23 %** | pointing 100 of found | point 23, stare 77 |
| call_me (shaka) | **0 %** of scored frames | - | **stare 100: shaka never shown** |

- **What transfers:** fist and thumbs-up work end to end; peace and rock stay quiet.
- **M3 thumb patch changes nothing here** (every cell identical to master). It cannot help shaka when no landmarks arrive.
- **thumbs_down -> fistbump** repeats HaGRID dislike (92 % fist, `m3-model-more`): four curled fingers and no upward thumb.
- **rest/curl/pinch are not clean negatives.** The frames viewed show spread, open hands, so an open-palm meme is defensible. This
  is not evidence of a false-trigger rate. It does show that idle open hands are a meme.
- **Aspect still matters:** scoring at aspect 1 loses two-palm detection on rest (100 → 23 % openPalm) and wave. The app passes the true aspect.

### The app's model on the same frames
```
label        frames  IMAGE  VIDEO  left-half  right-half  either-half
call_me         125      2      2          0           0            0
open_palm       125    100    100        100         100          100
point           126      0    100          6           0            6
three           126      2    100          0           0            0
```

Warm start (`carry-output.txt`): the same `call_me` frames fed straight after the `open_palm` frames, same model instance.
```
a_open_palm frames 125 | VIDEO found % 100 | IMAGE found % 100 | VIDEO-mode gestures {"openPalm+twoPalms":125}
b_call_me frames 125 | VIDEO found % 100 | IMAGE found % 2 | VIDEO-mode gestures {"shaka":125}
```
- From a cold start the model finds `call_me` in 2 % of frames. With tracking carried over it finds it in 100 % and the **unpatched
  rules read shaka 125/125**. The miss is in acquiring the hand (IMAGE mode, and VIDEO mode with nothing tracked), not in the rules.
  That it is the palm detector is my inference from how VIDEO mode skips detection while tracking.
- In `output.txt` terms this means a per-frame eval on landmarks (HaGRID's included) cannot see acquisition failures, and the
  result for one pose can depend on what the hand did just before. `model-in-loop` measured IMAGE mode only.
- The VIDEO 100 % for `point` and `three` in the first table is the same carry-over (both followed tracked hands in my frame order:
  call_me, open_palm, point, three). Do not read it as cold-start success: IMAGE mode finds them in 0 % and 2 %.

## Limits
- The warm start is a splice: the two clips are 100 s apart in the recording, and the hands happen to sit in similar places. A real
  open-palm -> shaka transition was not measured.
- Cause of the acquisition failure is unknown (viewpoint behind the hand, two hands, dim backlit hands, this person). One half of the
  frame alone does not help. A front-camera view may not have the problem: HaGRID call images had a hand found in 88 % (`model-in-loop`).
- CPU delegate; the phone uses GPU. No face, so hand-at-chin, hands-up and face memes are untested.

## Sources
- Dataset card and benchmark: https://huggingface.co/datasets/travis-moore/egocentric-xr-hand-gestures (its "hand found" table
  reports MediaPipe at 43 % point, 2 % call_me, 2 % three, against Apple Vision above 90 %); code
  https://github.com/angeloasante/egocentric-xr-hand-gestures (not run).
- MediaPipe Hand Landmarker running modes and tracking: https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker

## What the planner should do next
1. Do not count this as support for or against the M3 patch: it changed no cell.
2. In the owner's iPhone check (criterion 5) and any M2 clip, show each hand pose **from a cold start** (hand enters the frame already
   posed) as well as by changing from an open hand. Shaka and point first.
3. Keep HaGRID as the gate. This set is one person from the wrong viewpoint: useful for chooser replay, not for thresholds.
4. No new issue filed: thumbs-down -> fist is already tracked, and the acquisition result is unconfirmed for a front camera.

## Reproduce
```sh
mkdir -p D && cd D   # download data/metadata.csv and data/mediapipe_keypoints.jsonl from the revision above
node lab/ego-xr/run.mjs D
sh lab/ego-xr/fetch-frames.sh D call_me point three open_palm            # ~140 MB
CHROMIUM=... node lab/ego-xr/run-model.mjs D/frames model-rows.json      # ~20 min on CPU
# warm start: symlink frames/open_palm as C/a_open_palm and frames/call_me as C/b_call_me, then run-model.mjs C carry-rows.json
```
`model-output.txt` and `carry-output.txt` are tallies of those row files. `model-rows.json` predates the `gesture` column.

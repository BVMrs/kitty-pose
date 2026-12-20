# Face regression: dump a clip, replay it in `npm test` (`demo/face-dump.mjs`)

## What it does and why
Question: for a real face moving through a pose, does the app show the cat we expect? No open, licence-clean
dataset covers our face poses and only video covers head turn and tilt, so this demo plays a clip into the **real
app** as the front camera and records what MediaPipe and the app saw, frame by frame. `npm test` then replays the
recorded inputs through `memes.js` in milliseconds, so a threshold change is checked against real faces without
a browser.

## Concepts implemented
- **Fake camera.** ffmpeg converts the clip to Y4M (640 px wide, 30 fps), holds the first frame for `--lead` s
  and the last for `--tail` s. Headless Chromium plays it with `--use-file-for-fake-video-capture` into
  `index.html?cpu` at 390×844, so the whole pipeline (getUserMedia, MediaPipe, chooser) is exercised.
- **Frame-index barcode.** The app drops frames while MediaPipe is busy, so the clip frame is identified by a
  barcode in the bottom 8 pixel rows (`demo/face-trace.js`; round trip and corruption tested).
- **Trace hook.** `app.js` calls `globalThis.kittyTrace` (if set) after each detection; the dump keeps the 52
  blendshape scores, the 7 face landmarks `memes.js` reads, both hands' landmarks and the meme shown.
- **Replay.** `test/face-regression.test.js` feeds every dump through `faceFeatures()`, `handFeatures()` and
  `createChooser()` at clip time. Replay must equal what the app showed, and for each labelled segment the
  expected meme must be shown on ≥ 60 % of the frames from `from + 0.4 s` to `to`.
- **Privacy check.** The dump lists contacted hosts, POSTs and console errors: only the CDNs and 127.0.0.1, no POSTs.
- **Data:** 3 stimuli from Hadjikhani et al., "Look me in the eyes…", *Scientific Reports* 7, 3163 (2017),
  doi:10.1038/s41598-017-03378-5, CC BY 4.0 via Wikimedia Commons; each a 5 s morph from neutral to anger, fear
  or happiness. `demo/face-clips.json` pins sha256 and labels (clip seconds; `meme` may be a list).

## How to run it
```sh
node demo/fetch-face-clips.mjs     # 3 clips, ~0.5 MB, into ~/.cache/agent-data/kitty-pose/face-clips (sha256 pinned)
nix-shell -p ffmpeg-headless chromium --run 'node demo/face-dump.mjs --clips demo/face-clips.json'   # ~5 min
npm test                           # replays the dumps, ~0.5 s for this file
```
Needs Node 22, ffmpeg (`$FFMPEG`), Chromium (`$CHROMIUM`), network for the CDN model downloads (cached in the
browser profile only per run), 3 CPU cores; no GPU (software WebGL, hence `?cpu` and ~1.5 min per clip). Options:
`node demo/face-dump.mjs CLIP [--labels FILE] [--out FILE] [--lead S] [--tail S] [--width PX] [--fps N]`,
`--out-dir DIR`, `--gz`. Output default is `$KITTY_FACE_DUMPS` or `~/.cache/agent-data/kitty-pose/face-dumps/`.
`npm test` replays the committed gzipped dumps in `test/fixtures/face/` (~20 KB each) plus any dumps in that cache
folder. Your own clip: record each pose from the README table for a few seconds, write `NAME.labels.json`
(`{"segments":[{"from":1.0,"to":3.0,"meme":"pop"}]}`), run `node demo/face-dump.mjs NAME.mov`, then `npm test`.

## Sample results
Run 2026-11-29, commit `9ffefaa`, Chromium 149 headless, 3 CPU cores, dumps written to `/tmp` (not committed).
Total 4 m 55 s. Trimmed output:

```
$ node demo/face-dump.mjs --clips demo/face-clips.json --out-dir /tmp/k90/dumps
hadjikhani2017-anger: 203 frames detected of 250 (0 unreadable), 89.4 s
  replay == app on 203/203 frames
  hosts: 127.0.0.1 (older run listed the CDN hosts; now vendored, #99); POSTs: 0; console errors: 0
  ok   -2..0s want stare: 100% of 35 frames        ok   5..6.9s want stare: 100% of 26 frames
hadjikhani2017-fear: 264 frames detected of 282, 99.3 s;  replay == app on 264/264
  shown: -1.73s stare -> 2.93s close-stare
  ok   -2..0s want stare: 100% of 42 frames        ok   5..7s want shocked|close-stare: 100% of 47 frames (close-stare 47)
hadjikhani2017-happy: 273 frames detected of 280, 96.8 s;  replay == app on 273/273
  shown: -1.87s stare -> 1.87s smile
  ok   -2..0s want stare: 100% of 49 frames        ok   5..7.3s want smile|smug: 100% of 58 frames (smile 58)

$ npm test            # same run, committed fixtures
# tests 67   # pass 67   # fail 0   (test/face-regression.test.js: 16 tests, all ok)
```
How to read it: "frames detected of N" is how many clip frames the app processed before the next arrived (the rest
were dropped while MediaPipe was busy, and are not scored). "replay == app" means the offline replay of the dump
chooses the same meme as the live app on every frame, so the fast test is faithful. Each `ok` line is a labelled
segment: the share of frames showing the wanted meme. Neutral shows `stare`; the anger morph (brows down, mouth
closed) has no table row so also `stare`; fear reaches `close-stare` at 2.9 s; the happy morph reaches `smile` at
1.9 s. Frame counts differ slightly from the earlier run in [../DEMO.md](../DEMO.md) because dropped frames depend
on machine speed; the segment results are the same.

## Limits and next steps
- Only 3 clips and 4 of the README's poses (neutral, anger→default, fear, smile). Hissing, pop, side-eye, head tilt,
  hands and the rest are not covered; the owner's own clips are needed (record per the steps above).
- The anger and fear clips test "what the default or nearest cat is", not a charter threshold; there is no
  accuracy number across subjects.
- Replay is deterministic but the dump is machine-dependent (CPU delegate vs the phone's GPU delegate).
- Not run on an iPhone.

## Feature scan (`--all-landmarks`, `face-scan.mjs`)
`node demo/face-dump.mjs CLIP --all-landmarks --out DIR/x.dump.json` keeps all 478 face landmarks (the regression test
accepts it: it only needs the landmarks the app reads). `node demo/face-scan.mjs DIR [--sad REGEX] [--neutral REGEX]`
then prints, per blendshape and per landmark-geometry feature (mouth-corner drop, inner-brow raise, brow gap, ...,
all divided by cheek width), the AUC of the clips matching `--sad` (default "sad") against all other clips, and a
per-frame threshold check: the threshold is the most extreme value on the `--neutral` clips (default "neutral"), and
the report gives the share of sad frames beyond it. Run on the committed fixtures (blendshapes only):
`node demo/face-scan.mjs test/fixtures/face --sad fear --neutral anger` ranks eyeSquintRight first (AUC 0.977).

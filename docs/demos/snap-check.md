# Snap crop check (`demo/snap-check.mjs`)

## What it does and why
Question: when you press the shutter, does the shared meme contain the part of the camera frame you saw on screen?
The live view shows the camera with `object-fit: cover` (a centred crop); an earlier snap took a different crop,
so a raised hand visible on screen could be cut out of the meme.

## Concepts implemented
- **`object-fit: cover` geometry** ([CSS Images](https://www.w3.org/TR/css-images-3/#the-object-fit)): `crop.js`
  (`snapCamera`) computes the same centred window for the snap. The camera part of the 1080-px-wide image has the
  aspect of the live `.cam` box, clamped to 0.75–2 width/height; the cat part stays 1080×675.
- **Measuring with a synthetic frame.** The fake camera plays a frame whose luma ramps with the row and whose U
  chroma ramps with the column. Reading back the pixel values of the on-screen `.cam` screenshot and of the snap
  JPEG tells which window of the frame each shows, independent of picture content. Synthetic on purpose: it makes
  the crop measurable.
- Pass criterion: no edge differs by more than 3 % of the frame side.

## How to run it
```sh
nix-shell -p ffmpeg-headless chromium --run 'node demo/snap-check.mjs'      # ~50 s for 3 frame sizes
```
Options: `--sizes 720x1280,1280x720,640x480`, `--timeout S`, `--save DIR` (keep the snap JPEGs). Needs Node 22,
ffmpeg, Chromium; no network except the app's own CDN downloads; no GPU.

## Sample results
Run 2026-11-29, commit `9ffefaa`, Chromium 149 headless, `.cam` 390×374 (356 visible):

```
ok   frame 720x1280, snap 1080x1711
     live: x -3–721, y 333–1024 (54.3 % of the frame)
     snap: x 4–720, y 327–1023 (54.1 % of the frame); max edge difference 0.9 %
ok   frame 1280x720, snap 1080x1711
     live: x 261–1013, y -6–736 (60.6 %)   snap: x 261–1017, y 1–735 (60.2 %); max edge difference 0.9 %
ok   frame 640x480, snap 1080x1711
     live: x 69–568, y 3–486 (78.5 %)      snap: x 70–568, y 6–484 (77.6 %); max edge difference 0.7 %
```
How to read it: the x/y ranges are frame pixels shown. "Live" and "snap" agree to within 1 % of the frame in all
three shapes. Before the fix (2026-11-22 in [../DEMO.md](../DEMO.md)) a portrait frame kept 35 % in the snap
against 54 % on screen. Absolute edges are good to about ±3 %; live and snap are read the same way.

## Limits and next steps
- Which frame size iOS Safari delivers for an upright phone is assumed (portrait); the check rotates the ideal for
  portrait feeds the way iOS does but a real iPhone was not used.
- Only geometry is checked, not JPEG quality or the share sheet.

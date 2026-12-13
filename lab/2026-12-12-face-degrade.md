# face-degrade: does the face path survive small, dark, blurry or noisy pictures?

Date 2026-12-12. Code and raw output: `lab/face-degrade/` (`run.mjs`, `page.html`, `summarize.mjs`, `output.txt`, `rows.json`).
Companion of `degrade` (hands), which found the hand detector is the weak link.

## Question
The hand detector loses 41 % of hands at 96 px and 76 % under sigma-25 noise. Does the app's real face landmarker + `faceFeatures` + MEMES scoring degrade the same way?

## Method
Real app face model (float16 `face_landmarker.task`, tasks-vision 0.10.14, `outputFaceBlendshapes`, IMAGE mode, CPU delegate, headless Chromium 149) and the real `memes.js`.
Inputs: still frames cut with ffmpeg from the three committed-licence Hadjikhani 2017 clips (CC BY 4.0, 640x480): first frame (neutral) plus
1-4 frames from the held peak (last second; anger 1, fear 4, happy 3 usable frames; 11 images). The clips are only ~5 s, so peak = the clip end.
12 conditions on a canvas: native; long side 256/160/96/64 px; brightness x0.5/0.25/0.1; blur 2/4 px; additive Gaussian noise sigma 10/25 (of 255).
132 detections. Raw per-frame winner (no EMA/dwell) vs expected meme: neutral/anger -> stare, fear -> shocked/close-stare, happy -> smile/smug.
Tiny n (11 images, one person-set of 3 actors): this is a smoke-level result, not a rate.

## Results
- Face found in **100 %** of the 132 detections, including 64 px long side (64x48), brightness x0.1, blur 4 px and sigma-25 noise. Hands in the same conditions: 59 % / 67 % / 67 % / 24 %.
- Expected meme won on every frame in 11 of 12 conditions. Only miss: sigma-10 noise, fear peak 75 % (1 of 4 frames below the .35 threshold; argmax was still close-stare).
- Score levels move but stay on the right side: happy smile score .91 native, 1.0 at 160-256 px, .62 at 64 px, .84 at dim x0.25, .93 at dim x0.1. At 64 px the smile score drops to .62 but still clears the .35 floor.
- The shocked score was 0 in all fear frames (the meme shown is close-stare, as in `face-noise`); that is a property of these clips, not of the degradation.

## Reading
Faces are big in a selfie (the whole frame is the head) and the face model is a dedicated, more robust detector, so in the lab clips the face path is not where degradation bites; the hand path is.
Caveats: studio-lit frontal faces filling the frame, 3 subjects; a real selfie in dim light has a darker, off-axis, smaller face and phone noise is not iid. Stills have no temporal smoothing (VIDEO mode would help further).

## What the planner should do next
- No code change. Treat low-light/low-res robustness as a hand-only problem (see `degrade`, `hand-confidence`).
- If M2 gets a self-recorded face set, add a dim/low-res variant of it to the smoke test to replace this tiny-n result.
- Tooling note: Chromium 149 cannot decode Ogg Theora, so the first version of this harness (seeking a `<video>`) hung silently at `onloadeddata`; the harness now takes ffmpeg-extracted PNGs.

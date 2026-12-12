# face-noise: does a held face pose flicker if the detector is noisier than the lab clips?

Date 2026-12-11. Code and raw output: `lab/face-noise/noise.mjs`, `lab/face-noise/output.txt`.

## Question
`jitter` and `jitter-chooser` covered hand landmarks. Faces were not covered: the face memes read 52 blendshapes plus
7 landmarks (roll/yaw), and a phone in dim light is noisier than a studio clip. How much per-frame noise on a held
face pose does the real chooser absorb before the meme flickers?

## Method
- Inputs: the 3 committed real dumps (`test/fixtures/face/hadjikhani2017-{happy,anger,fear}`), one frame each from the
  neutral lead-in and one from the middle of the held peak (smile, anger = default stare, fear = close-stare).
- Each frame is repeated 20 s at 30 fps with i.i.d. Gaussian noise: additive on every blendshape (clipped to 0..1)
  and on the 7 landmark x/y (fraction of frame). Through real `frameFeatures` (faceFeatures + handFeatures) and
  `createChooser`. Count meme switches after the first second, and the share of the dominant meme.
- Anchor: real residual of the dumps (x minus mean of its two neighbours, scaled to a per-frame sd).
- Sweep: blendshape sd 0, .02, .05, .1, .15, .2 x landmark sd 0, .005, .01, .02, .03 = 30 cells x 6 frames = 180 runs.

## Results
- Real jitter in the dumps is tiny: blendshape sd 0.0007-0.0010; landmarks at or below the 1e-4 rounding of the dump.
  (MediaPipe VIDEO mode smooths, and the clips are studio-lit; a phone will be worse, but I have no measure of it.)
- Neutral and anger-peak frames (default stare): 0 switches in every one of the 30 cells, up to blendshape sd 0.2 and
  landmark sd 3 % of the frame.
- Happy peak: 0 switches up to blendshape sd 0.1 at any landmark noise. First flicker at blendshape sd 0.15: 3 switches/20 s,
  smile 96 %; worst cell (0.2 / 0.01) 7 switches, smile 75 %.
- Fear peak (close-stare, the weakest margin): 1 switch at 0.1/0.01 (99 % close-stare), 0.15/0.01 down to 63 %.
- So flicker starts at ~100x the jitter seen in the dumps, 50x the 0.02 that I would call a bad phone camera.

## Reading
The 220 ms dwell plus EMA absorb face noise comfortably; the face path is not where robustness risk lies. Hands are
(`jitter`, `burst-dropout`). Limits: three Western-studio clips of one study, i.i.d. noise (real noise is correlated,
which a smoother passes more easily), no motion blur or lighting change, and no cases near a ramp edge other than the
fear peak.

## What the planner should do next
Nothing for the app. Do not spend more on synthetic face noise. The open face risk is real dim-light/phone data
(owner's iPhone clips via `demo/face-dump.mjs`, which stay local): when those dumps exist, rerun this script on them
to replace the 0.001 anchor with a measured phone number.

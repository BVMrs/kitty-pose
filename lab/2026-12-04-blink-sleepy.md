# blink-sleepy: does a blink flip the cat to "zzz"?

## Question
`sleepy` ("zzz", `ramp(blink, 0.55, 0.8)`) has no veto and no hand/expression term (see [reachability](2026-11-19-reachability.md),
[mutation](2026-11-23-mutation.md)). Do ordinary blinks, slow blinks or laughing squeezes show it, and what is the
latency of the intended "close your eyes" pose? The committed real face dumps hold no blink (max `blink` .23, 0 frames >.55),
so this is a synthetic model, not a measurement of real MediaPipe blink scores.

## Method
`lab/blink-sleepy/sim.mjs`, `threshold.mjs`: trapezoid `eyeBlinkLeft/Right` (close / hold / open ms, peak), real
`faceFeatures` + `handFeatures([])` + `createChooser`, 30 and 15 fps, 100-200 random frame phases per row.
Note: `faceFeatures` alone leaves `pointing`/`fist`/`anyHand` undefined, so many scores become NaN→0 in the chooser
(my first run, where "laugh" = "neutral", hit this); merge `handFeatures` as app.js does.

## Results (neutral face, peak blink 1.0, 70 ms close, 100 ms open)
- Normal blink (70/40/100) and slow blink (100/100/150): zzz never shown at 30 or 15 fps (sleepy EMA peaks .92 at 30 fps, below the 220 ms dwell).
- Eyes-shut hold: <=100 ms never; 150 ms 31% (30 fps) / 6% (15 fps); >=175 ms 100% at 30 fps; >=225 ms 100% at 15 fps.
  So a deliberate ~0.25 s blink counts as "close your eyes". Plausible for a long blink (~0.3-0.4 s) but sits close to the tail of natural blink durations.
- Latency: zzz appears ~300 ms (30 fps) / ~350 ms (15 fps) after the eyes shut and, after the eyes reopen, **stays 600-750 ms**
  (return-to-default dwell 600 ms). A 0.3 s long blink therefore shows the sleeping cat for ~0.8 s, mostly with eyes open.
- Laughing squeeze (blink peak .7, hold 400, with smile .9 / jaw .5 / squint .6): zzz 0% (smile/pop outrank it); with a neutral face and the same squeeze 100% (800 ms). A big smile with eyes fully shut also stays `smile` (ties go to list order); a laugh with eyes fully shut (peak 1.0, hold>=250) shows zzz 100% at 30 fps, 0% at 15 fps with hold 250 (at 15 fps only the 450 ms hold gets there).
- Heavy lid, peak .6, hold 800: never (ramp starts at .55 but EMA reaches .2): the pose needs eyes truly shut.

## Reading
No bug found: ordinary blinks are safe, and the pose works. Two minor points: (1) the 0.6 s sticky tail after a long blink, (2) real blink scores
unverified. MediaPipe is known to raise eyeBlink when looking down at a phone (eyeLookDown coupling), which would be the real false-trigger
risk and cannot be tested without recorded data.

## Planner next
- Add to the M2 smoke clip / a self-recorded clip: normal blinks (must not trigger), eyes shut 1 s (must trigger), looking down at the phone (must not).
- A cheap regression test pinning this table (blink 150 ms no zzz at 30 fps; 300 ms yes) would catch chooser/ramp changes (mutation report: chooser constants 9/22 killed).
- No code change recommended.

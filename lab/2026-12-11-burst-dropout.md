# Bursty hand dropouts: the chooser absorbs bursts up to ~100 ms at any rate, but 400 ms+ bursts at 30 % loss drop the meme 2-3 times per 18 s

## Question
`choose-dynamics` (11-19) showed i.i.d. frame misses are absorbed (even 50 %). Real tracker loss is bursty: motion blur, a hand
turning edge-on, or a brief occlusion loses the hand for several frames in a row (`degrade` shows the detector finds no hand in
11-41 % of still images under bad conditions). How long and how frequent can the bursts be before a held pose visibly flickers?

## Method
`lab/burst-dropout/sim.mjs`: real `createChooser`, `handFeatures`, `faceFeatures` from master `memes.js`. A fist (hand fixture checked
to give `fist`=1) is held 20 s at 30 fps with a tracked neutral face. Hand presence follows a two-state Markov chain with long-run
missing fraction r and mean burst length L frames. 200 runs per cell; first 2 s ignored. Metrics: share of time `fistbump` is shown,
and the number of times it is left per 18 s. Output: `output.txt`.

## Results (share of time right meme shown / times it flickers away per 18 s)
| r (no hand) | L = 3 fr (100 ms) | 6 (200 ms) | 12 (400 ms) | 24 (800 ms) | 45 (1.5 s) |
|---|---|---|---|---|---|
| 10 % | 100 % / 0.00 | 99.2 % / 0.24 | 97.0 % / 0.80 | 95.1 % / 0.82 | 92.9 % / 0.74 |
| 30 % | 99.9 % / 0.01 | 98.1 % / 0.58 | 90.6 % / 2.1 | 82.3 % / 2.8 | 78.5 % / 2.2 |
| 50 % | 99.1 % / 0.04 | 94.4 % / 1.07 | 81.3 % / 3.4 | 70.6 % / 4.1 | 62.9 % / 3.5 |

- Bursts of up to ~3 frames are invisible even when half the frames lose the hand. A burst must outlast the smoothing (EMA < .35
  after ~3 frames) *and* the 600 ms fall-back hold to be shown; the flicker count rises from L = 6 because the geometric tail of burst lengths
  contains >600 ms runs, not because 200 ms gaps pass.
- At 10 % loss even 1.5 s bursts keep the right meme 93 % of the time; at 30 % with 400 ms+ bursts it flickers 2-3 times per 18 s.
- Onset: median first-shown 233 ms at low loss, 400-800 ms at 50 % loss with short bursts (frames lost during the 220 ms dwell reset the pending timer).
- Caveats: synthetic burst process; the real burst distribution of MediaPipe video mode (which tracks between detections) was not measured; one pose (fist).

## What the planner should do next
1. M2 phone smoke test: log the longest consecutive no-hand run and loss fraction; only worry if bursts exceed ~400 ms at >30 % loss.
2. If clips show such bursts, cheapest fix is a hold-last-hand of ~150-250 ms in `app.js` features() (not changing the chooser); do not touch the 600 ms return.
3. Cross-check with `degrade`: at 96 px input (59 % found) expect visible flicker; a minimum camera resolution (e.g. >=320 px) is the better lever.

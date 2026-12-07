# mirror-symmetry: does a left-right flip change the shown meme? (negative result)

## Question
The app uses the front camera (`mirror` CSS class) and MediaPipe reports Left/Right blendshapes and left/right
hands. Left-handed users, a mirrored source video or a rear camera must give the mirror-image result. Does any
meme score (or the chooser's shown meme) depend on handedness or on the sign of roll/yaw?

## Method
`lab/mirror-symmetry/run.mjs`: metamorphic test of the real `faceFeatures`, `handFeatures`, `MEMES[].score` and
`createChooser`. The mirror of a frame is x→1-x on every landmark, with the Left/Right blendshape pairs swapped and
the landmark index pairs 33↔263 and 234↔454 swapped. Compare every meme score (22) on the original and the mirror.
- Real clips: the 3 face fixtures (647 frames), also replayed through two choosers.
- 100k random sparse blendshape frames with random roll (±40°) and yaw.
- 100k synthetic hand frames (random finger subsets, rotation ±34°, 1–2 hands, positions, 5 aspects 9:16..16:9),
  feature and score compare, with the chin/forehead landmarks mirrored.
- Control: the same run with the landmark index swap removed (a wrong mirror).

## Results
| set | compares | mismatches |
|---|---|---|
| 3 real clips, scores | 14,234 | 0 |
| 3 real clips, chooser frames where shown meme differs | 647 frames | 0 |
| random face frames, scores | 2,200,000 | 0 |
| hands, features (9 per frame) | 900,000 | 0 |
| hands, scores | 2,200,000 | 0 |

Control (wrong mirror): 54,655 of 2.2 M random-face scores differ, and the chooser differs on 199/203, 228/232 and
82/212 clip frames, so the harness can see an asymmetry. Max (`smile`, `gazeSide`), average, `abs(roll)`,
`abs(yaw)` and y-only thumb tests make the logic exactly mirror-symmetric (tolerance 1e-9).

## What the planner should do
Nothing; this closes the "left-handed / mirrored / rear camera" question: no asymmetry in `memes.js`. Cheap to keep:
a 20-line mirror test in `test/memes.test.js` pins it against a future `Left`-only term (e.g. a one-sided smug).
Not covered: MediaPipe's own left/right accuracy on mirrored video, and drawn-cat (`cats.js`) symmetry. Both need a
browser or model.

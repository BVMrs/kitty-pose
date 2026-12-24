# clf-ceiling: what do the hand rules leave unused?

## Question
M1/M3 tune hand-written thresholds. How far are they from what the same 21 landmarks can give, and is any of the gap
reachable without a learned model? (Charter non-goal "no training our own models" is *proposed*; this is a measurement,
not a proposal to ship one.)

## Method
- Code: `lab/clf-ceiling/` (`extract.mjs` runs the real `handFeatures` of origin/master b5039de, and a copy with the M3
  thumb patch from `m3-candidate`: shaka t2 .2 + tp .6, thumbsUp up .25; `train.py` numpy classifiers on CPU).
- Data: HaGRIDv2 annotations fetched with `demo/fetch-hagrid.mjs` (pinned sha256). Fit on val (106k hands, 85 % of
  users fit, 15 % to set the reject threshold), score on test (176k hands, users disjoint from val, asserted).
  All aspect 0.75, as the `--check` gate assumes.
- Input: wrist-relative landmarks / palm size. Augmented with mirror, +-10 deg rotation, noise. Ambiguous classes
  left out of the fit, as the eval does not score them. Threshold set so that distinct false triggers match M3 rules.
- Transfer: 1,908 hands from the app's real hand model (rows of `dup-real`, `m3-model-more`, `m3-pinky-model`).

## Results 1: classifier vs rules (test, % ; full table in `output.txt`)
| | like | call | fist | one | palm | stop | distinct FT | no_gesture FT |
|---|---|---|---|---|---|---|---|---|
| rules, master | 96.0 | 64.5 | 96.0 | 99.0 | 78.9 | 3.3 | 2.5 | 53.0 |
| rules, M3 patch | 97.0 | 95.5 | 95.8 | 99.0 | 78.9 | 3.3 | 2.2 | 53.0 |
| linear (258 params) | 23.5 | 49.9 | 97.0 | 94.2 | 20.9 | 26.8 | 1.9 | 28.7 |
| MLP 16 (790) | 99.5 | 98.8 | 99.6 | 99.0 | 100.0 | 99.9 | 1.7 | 65.5 |
| MLP 64x64 (7.3k) | 99.6 | 99.0 | 99.7 | 99.2 | 100.0 | 99.9 | 1.3 | 62.8 |

- With the M3 patch, the rules are within 4 points of the MLP on like, call, fist and one. **The whole gap is the open
  palm (`stop` 3 % vs 99.9 %).**
- On app-model landmarks: MLP 64x64 like/call/fist/one/palm/stop = 91/89/88/86/94/96 vs M3 rules 84/87/89/87/86/9.
- Tilt: rules (M3) lose thumbs-up at large tilt (+90 deg: 15 %). The MLP with +-10 deg augmentation is worse (0 %);
  with +-45 deg it holds 97-100 % out to +-60 deg, but distinct false triggers rise to 14-21 % at +-60.
- MLP `no_gesture` varies 5-9 points between seeds. The MLP fires more than the rules on most look-alikes
  (holy 87 vs 41, timeout 86 vs 32).

## Results 2: the `stop` gap is one geometric cue, and `stop-discriminator` was wrong
`stop-discriminator` (2026-11-24) said `stop` and `four` are the same landmark shape and the ceiling is a label
question. They are not (`stopfour.txt`, test):
- MLP on stop vs four: 99.8 % / 0.0 % four-as-stop. 1-nearest-neighbour: 99.8 % accuracy.
- Single cues (AUC): thumb tip to ring MCP .984, to pinky MCP .979, index-middle tip gap .976.
  `four` folds the thumb across the palm and spreads the fingers; `stop` does neither.
- Why it was missed: its spread AUC of .24-.29 means .71-.76 with the sign flipped, the gap scan was broken, and
  thumb-to-pinky distance was not tried.

Rule tried in the real `memes.js` (on top of M3): openPalm = four fingers extended **and**
`d(tip4, mcp17) > T * size`, *replacing* the thumb test (`stoprule.txt`):
| | palm | stop | four -> palm | distinct FT | no_gesture FT | holy fires |
|---|---|---|---|---|---|---|
| test, M3 | 78.9 | 3.3 | 20.1 | 2.2 | 53.0 | 37.4 |
| test, T=.6 | 98.2 | 85.5 | 5.3 | 1.2 | 81.1 | 79.4 |
| test, T=.7 | 94.5 | 79.7 | 2.4 | 1.0 | 78.9 | 63.6 |
| val, T=.6 | 97.7 | 82.4 | 5.6 | 1.3 | 82.7 | 80.3 |
| app model, M3 | 85.7 | 8.5 | 14.3 | 7.9 | - | - |
| app model, T=.6 | 98.0 | 97.9 | 20.2 | 9.6 | - | - |
| app model, T=.7 | 96.9 | 97.9 | 10.7 | 8.0 | - | - |

- `npm test` passes 84/84 with T=.6 and T=.7.
- `eval-hagrid.js --check` **fails** for both, on `no_gesture` only (0.79-0.81 against a stored 0.531).
  `eval-check.txt`.
- Keeping the old thumb test as an alternative (`thumb || d > T`) is worse everywhere for false triggers.

## Limits
- `no_gesture` is the price: most of those hands are open and relaxed (`no-gesture-floor`), so a rule that accepts
  `stop` accepts them. In the app, a resting open hand would show "no." more often. Not tested with real users.
  n=607 hands.
- HaGRID posers hold `stop` and `four` in stylised ways. A user's splayed palm with the thumb out still passes the
  rule; how real users hold these is unmeasured.
- T was swept with test in view (val agrees). Model-output samples are small (stop 94, four 84) and come from v1/v2
  stills whose users may overlap val. No phone, no video.
- The MLP learns the annotator's landmarks and HaGRID's label conventions; its numbers are a ceiling for this data,
  not a product estimate.

## What the planner should do next
1. Do not build a classifier now. After the M3 thumb patch, rules match it except on open palm, and it costs a
   training pipeline, a charter change and a CC BY-SA question for the weights.
2. Put the open-palm rule to the owner as a product choice (follow-up filed): "stop" works (3 -> 80-86 %) vs a
   resting open hand triggers it (`no_gesture` 53 -> 80 %). D-29's gate forbids it as it stands.
3. If open palm is changed, T=.7 is the safer value (fewer `four` fires, also on model output).
4. Drop the "stop/four is a label problem" conclusion from `stop-discriminator`.

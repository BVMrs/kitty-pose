# Resting face across 102 people: which cat does a face that does nothing get?

## Question
The default cat (`stare`) should show when you do nothing. Earlier lab work only had FER2013 (48x48 grey, undocumented labels),
where `crying` and `side-eye` fired on 14-25 % of "neutral-like" faces, and three acted clips. What happens on many identities
with labelled neutral photos, how often is a smile missed, and would a per-user neutral calibration help?

## Method
- Data: Face Research Lab London Set (DeBruine & Jones 2017, doi:10.6084/m9.figshare.5047666 v5): 102 adults, 1350x1350 studio
  photos; neutral front, smiling front, neutral 3/4 and profile (both sides). 612 images.
- `lab/resting-face/run.mjs` + `page.html`: headless Chromium, the app's vendored wasm and `face_landmarker.task` (CPU delegate),
  image drawn at 720x720, VIDEO mode as in the app (blank frames between people, still held 8 frames); IMAGE mode as a check.
- `analyse.mjs`: real `faceFeatures()` and `createChooser()`, features held 3 s, no hands. Full output in `output.txt`.
- To rerun: unzip each condition into `.agent-work/london/img/<condition>/`, then
  `CHROMIUM=... node lab/resting-face/run.mjs .agent-work/london/img .agent-work/london/rows.json` and
  `node lab/resting-face/analyse.mjs .agent-work/london/rows.json london_faces_info.csv`.
- **Licence: not established.** The figshare API returns no licence; the description gives the consent wording ("used in lab-based
  and web-based studies ..."). Images and per-person values stay in `.agent-work/` (git-ignored); only aggregates are committed.
  Do not commit dumps from this set as test fixtures without checking the licence on the figshare page.

## Results
**Resting face: 95 of 102 show `stare`** (6.9 % do not, 95 % CI 3-13): `close-stare` 6, `side-eye` 1. `crying` 0.
- The `close-stare` cases come from the raised-brows path (median browInnerUp .43, browOuterUp .40, eyeWide .01), not from wide eyes.
- IMAGE mode is a bit worse: 11 of 102 (close-stare 10, side-eye 1).
- By group (small): 4 of 13 Black participants vs 3 of 89 others (Fisher p = .005, not corrected for the several splits tried).
  Female 5/49, male 2/53. Worth re-testing on another set; too small to tune on.
- This does not reproduce the FER2013 concern. `mouthFrown` is 0.00 even at the 98th percentile, so `crying` cannot fire from a
  frown here (same direction as the open issue on real sad faces).

**Smile: 65 of 102 smiling photos show `smile` or `smug`; 36 show `stare`, 1 `close-stare`.** `mouthSmile` percentiles 10/25/50 are
.09/.33/.69, mouth closed in most (jawOpen median 0). Lowering the ramp helps only a little:

| smile ramp | smiling front -> smile/smug | resting face -> smile | neutral 3/4 -> smile |
|---|---|---|---|
| .45..80 (today) | 65/102 | 0/102 | 0/204 |
| .35..70 | 68/102 | 2/102 | 2/204 |
| .30..65 | 70/102 | 2/102 | 3/204 |
| .25..60 | 72/102 | 3/102 | 3/204 |
| .20..55 | 78/102 | 4/102 | 3/204 |

These are posed smiles for a portrait; the README asks for a **big** smile, so part of the 36 may be smiles the app is right to ignore
(the images were not rated here). A lower ramp would also make `smile` override hand memes more often (`expression-vs-hand`).

**Head turn:** at 3/4 view (about 45 deg) `lookaway` shows on 96 and 100 of 102. At profile (about 90 deg) a face is found on only
13 and 8 of 102, so the app mostly loses the head there. This brackets the unmeasured loss angle T in `face-lost` (between 45 and 90 deg
for most people, for stills).

**Per-user neutral calibration** (subtract k x own neutral-front blendshapes), tested on other photos of the same person:

| k | neutral 3/4, yaw/roll forced to 0, not stare | smiling front -> smile/smug |
|---|---|---|
| 0 | 31/204 (15.2 %) | 65/102 |
| 0.5 | 16/204 (7.8 %) | 62/102 |
| 1 | 5/204 (2.5 %) | 60/102 |

The three committed Hadjikhani clips pass their segments at k = 0, 0.5 and 1. Calibration removes most expression false triggers but
costs some smiles. The 3/4 column is a stand-in: forcing yaw to 0 is artificial (in the app `lookaway` wins those views) and pose
itself shifts blendshapes.

## Limits
Studio light, high resolution, camera at eye level, people told to hold a neutral face: a phone held low in a dim room is different.
Stills, so no blinking or speech. CPU delegate, not the phone's GPU. Nothing here scores pop, hiss, shocked, sleepy, huh or sad faces.

## Sources
- DeBruine, L. M. & Jones, B. C. (2017), Face Research Lab London Set, https://doi.org/10.6084/m9.figshare.5047666
- FEI face database (considered first; its page returned 403, not used): https://fei.edu.br/~cet/facedatabase.html

## What the planner should do next
1. **Nothing to build for resting faces.** Do not add a calibration step or retune `crying`/`side-eye` on the FER2013 numbers
   (this replaces item 4 of `face-blendshape-fer`): 93 % of resting faces already get `stare`.
2. Keep the smile ramp. If the owner's phone check says smiles are missed, `.30..65` is the first candidate (+5 of 102, 2 resting faces).
3. In the owner's phone check, include one relaxed-face step with raised-ish brows: `close-stare` is the likeliest wrong cat.
4. If calibration is ever wanted (for example after complaints of a wrong cat at rest), k = 0.5 is the milder option; it needs a UI
   for capturing the neutral face, so it is a product decision.

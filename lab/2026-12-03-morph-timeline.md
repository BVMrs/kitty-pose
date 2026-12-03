# morph-timeline: what the app shows while a real face morphs into an expression

## Question
The M2 face regression only checks the settled end of each clip (`checkSegments` skips the first 0.4 s of a segment).
What does a person see *on the way* — which memes appear, in what order, how late? Data: the three committed CC BY
Hadjikhani 2017 dumps (`test/fixtures/face/`, real MediaPipe blendshapes, each a 5 s neutral→expression morph),
replayed through the real `createChooser()` / `MEMES` scores (clip clock). No new data, no GPU.

## Method
`lab/morph-timeline/run.mjs` (run-length timeline of the shown meme + raw top score), `detail.mjs` (raw scores per
frame and peaks), `onset.mjs` (first frame where the driving blendshape > 0.1 vs first non-default meme shown).
Run from the repo root: `node lab/morph-timeline/run.mjs` etc.

## Results
| clip | driver >0.1 | first meme shown | what is shown |
|---|---|---|---|
| anger | never | never | `stare` the whole clip; no meme scores above 0.18 (known: no row in the README table) |
| fear | browInnerUp at 1.37 s | close-stare at 2.97 s (+1.60 s) | stare → close-stare (3.5 s), `crying` peaks at 0.17 and never shows; clean |
| happy | mouthSmile at 0.50 s | **smug at 1.67 s**, smile at 2.10 s (+1.60 s) | stare → smug (0.43 s) → smile (4.07 s) |

- The morph is a slow linear video morph, so the +1.6 s is mostly the clip, not the app. The app's own part: fear raw
  `close-stare` reaches 0.53 at 2.80 s and is shown at 2.97 s (0.17 s, as in `choose-dynamics`).
- **Happy shows the wrong meme first.** A real smile squints (Duchenne): `smug` (`squint` 0.25–0.6 × `smile` 0.2–0.55)
  rises earlier than `smile` (ramp 0.45–0.8). At 1.4 s raw smug is 0.38 vs smile 0.24; the chooser shows smug at 1.67 s
  and only hands over at 2.10 s, when smile has reached ~0.73 of the blendshape and raw smile is 0.85 vs smug 0.56.
  So the smile meme comes ~0.4 s after the smile score already led (raw smile > smug from ~1.55 s), because
  switching away from a shown meme needs the challenger's EMA ≥ current + 0.08 plus the 220 ms dwell.
  Every full smile ramp on this clip therefore flashes the "heh." (smirk) cat first.
- Settled states are right (smile 1.00, close-stare 1.00 peaks); the existing regression passes and cannot see this.

## Caveats
One face, one morph speed, one clip per expression (n=1 each); real onsets are faster, which shortens the smug window
but not the ordering. Not run in a browser.

## What the planner should do next
1. Cheap regression that catches it: in `test/face-regression.test.js`, for the happy dump assert no `smug` frame
   before the first `smile` frame (or allow ≤ 0.15 s). Fails today (0.43 s).
2. Candidate fix to evaluate against the three dumps + `jitter-chooser`: give `smug` a veto when smile is high
   (`not(ramp(f.smile, 0.55, 0.75))`), or lower smile's ramp start to 0.35. Needs a real smug clip first (none of the
   three clips is smug), so this is an owner-recorded-clip item (M2).
3. Anger gives nothing at all: already tracked (`crying never shows on real sad faces`, README table has no anger row).

Sources: Hadjikhani et al., Sci Rep 7:3163 (2017), doi:10.1038/s41598-017-03378-5 (CC BY 4.0), via `demo/face-clips.json`.

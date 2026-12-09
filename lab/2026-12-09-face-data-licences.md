# Which face-video data may the face benchmark use? Licence check of the sets the lab already touched, plus the usual candidates

Date 2026-12-09. Track (c) prior art, small. No code and no new numbers: the earlier face results (expression-vs-hand, morph-timeline) stand.

## Question
`expression-vs-hand` (2026-11-25) scored 3,780 real face frames, 28 "k76" dumps, of which the RAVDESS and Livingstone ones are acted-emotion
video. `face-blendshape-fer` (2026-11-18) said "no licence-clean open face benchmark found". Is the data we actually used clean to keep
in, or derive anything committed from, this repo, and is there a clean substitute for the face poses the 3 committed clips do not cover?

## Method
Read the licence fields at the source (Zenodo, GitHub, dataset terms pages) on 2026-12-09. Checked what the repo commits
(`test/fixtures/face/`, 3 Hadjikhani CC BY 4.0 dumps, ~20 KB each) and what lives only in the agent cache (`~/.cache/agent-data/kitty-pose/`).
The cache folders `ravdess/` and `k76-full/` are empty now, so the 11-25 numbers cannot be re-run without re-fetching.

## Results
| Set | What it gives us | Licence (source) | Verdict |
|---|---|---|---|
| Hadjikhani 2017 morph clips (in repo) | neutral→anger/fear/happy, 3 clips | CC BY 4.0 (Wikimedia Commons) | clean, dumps committed; covers 3 of 12 face memes |
| RAVDESS video, 24 actors, ~0.5 GB per actor zip | acted neutral/calm/happy/sad/angry/fearful/disgust/surprise | Zenodo "Rights": CC BY-NC-SA 4.0; "commercial licences can be purchased" | used on 11-25 only as local dumps; NC + share-alike: **do not commit RAVDESS-derived dumps or clips**; fine as a local measurement, cite it |
| CREMA-D, 7,442 clips, 91 actors (.flv) | acted anger/disgust/fear/happy/neutral/sad | ODbL, contents under DbCL 1.0 (GitHub README) | permits commercial use with attribution and share-alike on *derived databases*: a committed dump set would have to be ODbL; the git repo is ~7.5 GB of LFS, only a local run is sensible |
| DFEW | in-the-wild movie clips | non-commercial research only, derived data included (dfew-dataset.github.io terms) | no |
| AM-FED | webcam smiles | CC BY-NC-SA 3.0 | no (as 11-18) |
| RAF-DB, AffectNet, EmotiW | stills / clips | non-commercial or application-gated (survey table, not first-hand) | no |
| Aff-Wild2 | in-the-wild video | one survey says academic and royalty-bearing commercial; official terms not read | unverified |

Findings that matter:
1. The project's repo has no licence yet (open owner issue on photo provenance and a repo licence). Until it does, anything derived from an NC-SA set
   has no legal home in the repo, so the current rule (only CC BY dumps committed, others cache-local) is right; it is just not written down.
2. Nothing here covers hiss, pop, sleepy, huh, lookaway or side-eye with a clean licence. RAVDESS "surprised"/"angry" would, but only locally.
   That reconfirms the 11-18 recommendation: owner-recorded clips (docs/DEMO.md "your own clip") are the only route that covers all 12 face memes
   and is unencumbered.
3. The 11-25 `expression-vs-hand` result (hand beats face 91.5 % today, 100 % patched) is a local, non-redistributable measurement. Its
   *method* is reusable on the 3 committed clips; the 7-label numbers are not reproducible from the repo.

## Caveats
- Licence texts read through a page-summarising tool, not from the licence files themselves; the Zenodo field and the CREMA-D README are the strongest. I did not
  find MEAD, and Aff-Wild2's official terms were not read.
- Nothing in this note is legal advice; "derived dump = derived work" is the conservative reading, which the NC-SA/ODbL texts support but I did not test.

## What the planner should do next
1. Add one paragraph to docs/DEMO.md (face-regression section): committed dumps are CC BY only; RAVDESS/CREMA-D are local-only (NC-SA / ODbL share-alike), never committed. Filed as a follow-up.
2. Keep the face benchmark out of M1/`--check`; M2/M3 face coverage = owner clips (cache-local) plus the 3 CC BY dumps.
3. If more committed face clips are wanted, search Wikimedia Commons / Pexels-style CC0/CC BY expression videos, record sha256 in `demo/face-clips.json` as done for the 3 existing ones.

## Sources
- RAVDESS (Livingstone & Russo 2018): https://zenodo.org/record/1188976 ; paper https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0196391
- CREMA-D: https://github.com/CheyneyComputerScience/CREMA-D
- DFEW terms: https://dfew-dataset.github.io/download.html
- Aff-Wild2: https://ibug.doc.ic.ac.uk/resources/aff-wild2/
- Earlier lab notes: lab/2026-11-18-face-blendshape-fer.md, lab/2026-11-25-expression-vs-hand.md

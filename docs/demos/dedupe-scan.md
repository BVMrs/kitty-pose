# Dedupe scan (`demo/dedupe-scan.mjs`)

**What it checks.** `handFeatures()` in `memes.js` drops a hand whose wrist is within 0.3x hand size (wrist to middle
MCP, at the frame aspect) of an earlier hand, because the tracker can report one hand twice. Two real hands with
touching wrists would be merged the same way (wizard, two open palms, would read as stop, one palm). The scan measures
how often that happens on real two-hand images (issue #119).

**Data.** HaGRIDv2 test split annotations with MediaPipe hand landmarks (Kapitanov et al., WACV 2024,
https://github.com/hukenovs/hagrid); fetch with `node demo/fetch-hagrid.mjs`. Only images with at least two hands
that have 21 landmarks count. For each, the smallest ratio of wrist gap to hand size over all hand pairs is taken
(aspect 0.75, as in `demo/thresholds.json`).

**Run.** `node demo/dedupe-scan.mjs [--split val] [--aspect 0.75] [--json]` (about 10 s).

**Sample results** (2026-12-20, HaGRIDv2 test, 34 classes, aspect 0.75, memes.js at `aa2e78d`):

| class | images with 2 hands | merged by 0.3x | share | median ratio |
|---|---|---|---|---|
| holy (palms together) | 2480 | 1316 | 53 % | 0.257 |
| timeout (flat hands in a T) | 1367 | 42 | 3.1 % | 2.73 |
| hand_heart | 4222 | 1 | 0.02 % | 2.67 |
| xsign (crossed forearms) | 2250 | 0 | 0 % | 1.58 |
| the other 29 classes | ~42,000 | 0 to 19 each | under 3 % | 1.3 to 10 |

Images with two hands whose smallest ratio falls under a threshold, "holy" versus every other class together:

| threshold | 0.02 | 0.05 | 0.1 | 0.15 | 0.2 | 0.3 (current) |
|---|---|---|---|---|---|---|
| holy | 74 | 319 | 669 | 916 | 1099 | 1316 |
| other classes | 31 | 83 | 134 | 166 | 182 | 203 |

**Reading it.** Outside "holy" the merged images are almost all at a ratio below 0.05: the same hand reported twice
(or two annotations on one hand), which the dedupe is meant to remove. Palm-to-palm hands are real, touching wrists:
53 % of them fall under 0.3x, so with the current threshold a two-palms-together pose is read as one palm. Lowering
the factor to 0.1 would still merge 27 % of them, so the threshold alone does not separate tracker duplicates from
touching hands (a duplicate has a near-zero gap, below about 0.02-0.05); this is filed as a follow-up. The per-hand
HaGRID eval (`demo/eval-hagrid.js`) scores one hand at a time and is not affected by the dedupe, so
`demo/thresholds.json` is unchanged. Boundary tests (gap 0.29x merges, 0.31x keeps both) are in `test/memes.test.js`.

**Limits.** HaGRID labels are not "two hands in a selfie": the images are shot from a distance, and a pair with a
near-zero gap may also be a double annotation rather than a tracker duplicate. The scan does not see MediaPipe's own
duplicate behaviour in the app.

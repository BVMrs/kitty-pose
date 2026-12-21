# dup-vs-touch: can a whole-hand shape test tell tracker duplicates from touching palms?

## Question
Open PR (issue #119, `dedupe-scan`) shows the 0.3x wrist-gap dedupe in `handFeatures` merges 53 % of real palms-together ("holy") images, and that lowering the factor to 0.1 still merges 27 %. It files a follow-up: "separate tracker duplicates from touching hands". Does a rule on the whole 21-point shape do that, where the wrist gap cannot?

## Method
`lab/dup-vs-touch/run.mjs` (Node only, ~10 s), HaGRIDv2 test landmarks, true-ish aspect 0.75.
- Negatives (real touching hands): all 2,480 `holy` images (each has 2 bboxes, label holy+holy, so two real annotated hands) and 41,716 other two-hand images.
- Positives (duplicates): 5,707 single-hand images (5 % sample), each copied with Gaussian jitter of 0.5 / 1 / 2 / 4 % of hand size on every landmark. This is a model: real tracker duplicates are unmeasured (`duplicate-hand` assumed an exact copy).
- Features: r = wrist gap / hand size (the current rule); s = mean over 21 landmarks of the distance between the two hands / hand size.
Output: `lab/dup-vs-touch/output.txt`.

## Results
Distribution (percentiles): holy r p5/p50/p95 = .026/.257/2.31, s = .019/.031/.154 (p5/p50/p95 of s). Other two-hand images: r median 6.1, s median 1.2. Jittered duplicates: s ≈ jitter (.005, .01, .02, .04 of size), r ≈ 1.2x jitter.

| rule | dup caught at jitter .5/1/2/4 % | holy merged | other 2-hand merged |
|---|---|---|---|
| r < .30 (current) | 100/100/100/100 | **53.1 %** | 0.5 % |
| r < .10 | 100/100/100/95.7 | 27.0 % | 0.3 % |
| r < .05 | 100/100/95.9/54.5 | 12.9 % | 0.2 % |
| s < .02 | 100/100/3.2/0 | 1.2 % | 0.1 % |
| **s < .03** | 100/100/95.1/0 | **4.9 %** | 0.2 % |
| s < .05 | 100/100/100/49.9 | 16.3 % | 0.3 % |
| s < .08 | 100/100/100/100 | 27.4 % | 0.3 % |
| r < .3 and s < .12 | all 100 | 39.1 % | 0.4 % |

1. **The wrist gap is the wrong feature; the shape distance is a better one.** At equal duplicate recall for jitter ≤2 %, `s < .03` merges 4.9 % of palms-together images vs 12.9 % for `r < .05` (which only catches 96 % of 2 % duplicates) and 53 % for today's rule.
2. **There is a floor.** Holy hands overlap so closely that 5 % of them have s < .03 and 16 % s < .05 (never below .01). A duplicate jittered at 4 % cannot be told from touching palms by any single geometric threshold: catching it merges ≥ 27 % of holy images. The only clean signal for that case would be handedness (left vs right label) from the landmarker, which `handFeatures` is not given; unverified that it is reliable for overlapping palms.
3. **What the threshold depends on is the unmeasured thing:** the real jitter of a duplicated detection. If MediaPipe duplicates are exact or nearly so (under 1-2 % of hand size), `s < .02`-.03 removes them and keeps ≥ 95 % of touching palms. If they are looser (4 %), nothing geometric works.
4. In the HaGRID data alone, 0.5 % of non-holy two-hand images fall under r < .3, and most under .05 (PR's table), consistent with near-exact copies, but they could also be double annotations.

## Caveats
Duplicates are simulated (independent Gaussian jitter, same aspect); holy is the worst case for touching hands, a selfie of two real hands touching is not in the data; HaGRID landmarks come from MediaPipe on stills, not video tracking, so a tracker-level duplicate may behave differently; 5 % single-hand sample, one seed.

## What the planner should do next
- On the dedupe PR (#119 branch): the 0.3x wrist rule is a poor test of duplicates; do not merge it as "validated". Reword the follow-up: replace with `mean 21-point distance < ~0.03 x size` (keeps ~95 % of palms-together, catches jitter ≤ 2 %), after the measurement below.
- Cheap measurement before tuning: log, in the M2 phone/fake-camera smoke run or a short real clip with `numHands:2` and one hand, how often a second hand appears and its s; that fixes the threshold. Also check whether landmarker handedness differs in overlapping palms.
- PR-FINDING #119: the scan counts r<0.3 itself rather than calling handFeatures (its own comment says so), and on real data the 0.3 factor merges 53 % of palms-together; a shape-distance test merges 4.9 % at the same duplicate recall for jitter ≤2 %.

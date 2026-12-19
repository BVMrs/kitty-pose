# De-dup rule of the open handFeatures PR (issue 88) on 44,195 real two-hand HaGRID annotations

## Question
The open PR "handFeatures: de-duplicate near-identical hands" drops a hand whose wrist is within 0.3 x (earlier hand's wrist-to-landmark-9
distance) of an earlier hand's wrist, before counting `twoPalms` / `handsUp`. The earlier lab (`duplicate-hand`) only had synthetic hands and
said "whether the tracker really emits duplicates is not measured". Two questions: (1) does real landmark data contain duplicated hands, and how
often? (2) does the wrist rule also merge two genuinely different hands (a false merge that would cost a real `wizard`/`yippee`)?

## Method
`lab/dedupe-real/run.mjs` and `wizard.mjs` (outputs `output.txt`, `output-wizard.txt`). Data: HaGRID v2 **test** annotations (the landmark JSONs
cached by `hagrid-baseline`; landmarks come from MediaPipe run by the HaGRID authors, no pixels). Rule copied verbatim from the PR branch's
`memes.js` (line 115), master's real `handFeatures` for the rest. True aspect is not in these JSONs, so I used 1, 4:3 and 16:9 (the rule
moves by <=0.4 pt between them). "Near-copy" = every one of the 21 landmarks within 0.1 hand-sizes of the other hand's. No browser/model run
(none available in this sandbox), so this is the annotation-side evidence, not a live-tracker rate.

## Results
- 44,195 images carry exactly two hands. The rule merges 1,443 / 1,362 / 1,265 of them (3.3 / 3.1 / 2.9 %) at aspect 1 / 4:3 / 16:9.
- **Almost all of that is one class: `holy` (praying hands, palms pressed together).** 1,152 of its 2,480 two-hand images (46 % at 4:3; 33 % of
  all `holy` images) are merged. Median wrist gap there is 0.36 hand-sizes, 1st percentile 0.01. Only 151 of the 1,152 are near-copies; the rest
  are two real, overlapping hands with different finger positions. Outside `holy`, the rule merges 0-45 images per class
  (`timeout` 45 of 1,367, `take_picture` 18 of 2,778, `peace_inverted` 17, `two_up_inverted` 19; all other classes <= 11, most < 0.7 %).
- True duplicates do exist in real tracker output but are rare: in the single-hand-gesture classes (dislike, like, one, peace, stop, ...) the
  near-copy count is 0-10 per ~5,000 images (~0.1 %), e.g. like 9, dislike 6, two_up_inverted 10, peace_inverted 10.
- Effect on `twoPalms` (wizard trigger), all 156,934 test images with a hand: 3.78 % -> 3.44 %. By class: `holy` 27.0 % -> 12.7 % (the one big change),
  `hand_heart` 68.7 % unchanged (1 merged), `palm` 8.4 % unchanged (1 merged), four 4.5 -> 4.4, timeout 5.4 -> 5.1; others unchanged or <= 0.1 pt.
- So the rule does not cost real wizards in this data: of the real two-open-palm class (`palm`), 1 of 931 two-hand images is merged. Where it does
  fire on genuine two-hand poses it removes a false wizard (prayer hands read as two open palms).

## Caveats
- Annotation landmarks, not live tracker output; HaGRID's detector runs on a cropped box per hand, which may produce more overlap copies than
  the app's two-hand tracker. The ~0.1 % near-copy rate is therefore an upper-ish hint, not the app's rate.
- A fully overlapped pair with different fingers (`holy`) is merged to the earlier hand only; which of the two survives is list order, so the
  surviving hand's gesture flags can differ frame to frame. Not measured here.
- Master has no dedupe; the PR is unmerged. Nothing broke: the PR's own rule is consistent with these numbers.

## What the planner should do next
- The PR is supported: real duplicates exist (~0.1 %), the false-merge rate on distinct hands is < 1 % outside overlapping-hand poses, and
  `twoPalms` on prayer hands halves. No change needed; its test could add one real `holy` fixture (two overlapping hands, different fingers)
  asserting the documented behaviour (counts as one hand, so no wizard).
- The wizard on `hand_heart` (68.7 % twoPalms) is far larger than anything dedupe touches; covered by `wizard`, still a product call.

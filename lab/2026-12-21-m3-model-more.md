# m3-model-more: does the M3 thumb patch add false triggers on the app's real hand-model landmarks for 7 more HaGRID classes?

## Question
`m3-model` checked the patch on 11 classes of the cj-mills 384p sample but listed untested look-alikes. Which of the sample's other 7 classes (dislike, mute, two_up, two_up_inverted, peace_inverted, stop_inverted, three2) change under the patch when the landmarks come from the app's real model?

## Method
Same pipeline as `dup-real` / `m3-model`: 100 evenly spaced images per class Range-fetched from the cj-mills HaGRID 384p sample zip (`fetch-images.mjs`, CC BY-SA 4.0, HaGRID v1 images), vendored tasks-vision 0.10.14 hand model in headless Chromium 149 (CPU, IMAGE mode, numHands:2, default confidences, true aspect) via `lab/dup-real/run.mjs`, then `lab/m3-model/run.mjs` with textual copies of the real `memes.js` (`lab/m3-candidate/patch.mjs`): master, `t2 .2` only, full6 (t2 .2 + tp .6 + up .25). Hand 0, first fired of the 5 hand gestures. Output: `lab/m3-model-more/output.txt`. Images and rows stay in git-ignored `.agent-work/`.

## Results (% of found hands; found 78-97 of 100)
| class (found) | master | `t2 .2` only | full6 |
|---|---|---|---|
| dislike (87) | fist 92.0, palm 4.6, none 2.3 | identical | identical |
| mute (87) | pointing 79.3, fist 9.2, thumbsUp 1.1, shaka 1.1 | identical | shaka 0 (one image to none) |
| two_up (93) | none 92.5, fist 4.3, palm 3.2 | identical | identical |
| two_up_inverted (92) | none 92.4, palm 5.4 | identical | identical |
| peace_inverted (95), stop_inverted (78), three2 (97) | none 92-98 | identical | identical |

1. **Zero change on 6 of 7 classes under either patch variant; the seventh (mute) moves by one image**, and in the good direction (shaka 1.1 to 0). Nothing here is a new false trigger from the patch.
2. **`dislike` (thumb down) fires fist on 92 % of found hands**, on master and patched alike, which matches the eval's `dislike -> fist` mapping. In the app a thumbs-down shows the fist meme. Not a patch issue; a product note.
3. **`mute` (finger on lips) shows pointing 79 %**, again unchanged.
4. Together with `m3-model`, 18 of the sample's 18 classes are now checked on real model landmarks; the patch changes only `call` (+27 pts).

## Caveats
n = 100 per class (78-97 found), CIs about ±7 pts per cell; stills only; HaGRID v1 sample; hand 0 only. The sample has no `little_finger` or `hand_heart*`, the two classes where the patch's false triggers actually arise (`false-trigger-exact`), so the headline veto check on model landmarks remains open: it needs v2 images.

## What the planner should do next
- The M3 patch PR can say: no false-trigger change on 18/18 sample classes with real model landmarks. Nothing new to file; the little_finger follow-up from `m3-model` stands.

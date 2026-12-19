# gesture-signatures: which unmapped HaGRID gestures could be a NEW meme?

## Question
Today 5 hand gestures are scored (M1). HaGRID has 28 other classes. For M3 / future memes: which of them have a clean
finger-state signature through the real `fingerState()` that no existing gesture already claims, and what would a rule cost
in false fires? (Design/evidence only; no memes or thresholds changed.)

## Method
`lab/gesture-signatures/run.mjs` (output in `output.txt`): real `fingerState()` + `handFeatures()` from `memes.js` on the cached
HaGRID v2 test annotations (single-hand images, class label occurs once; 4:3 aspect assumed because unmapped classes have no
sizes file, as in earlier labs). Signature = (thumb, index, middle, ring, pinky) extended bits. Because the thumb bit is the
noisy one, candidate rules ignore it (index, middle, ring, pinky).

## Results
- Existing flags already fire on 9 look-alike classes (dislike 100 %, thumb_index 100 %, mute 90 %, point 80 %, grabbing 53 %,
  grip 50 %): a new gesture must not share their signatures. Those are already measured in meme-confusion.
- Classes that fire NO current flag and have a pure four-finger pattern (recall of target / fires on other classes):

| candidate | pattern (idx mid ring pinky) | recall on target classes | fires on other classes | on no_gesture |
|---|---|---|---|---|
| peace / V (peace, peace_inverted, two_up, two_up_inverted) | 1100 | 99 % | 9.8 % (8,207), but ~7.3k of that is three2 and three_gun, which are also index+middle; real foreign ≈ 0.9 % | 5 % |
| rock / horns | 1001 | 99 % | 0.6 % (539; mute, grip, grabbing) | 0 % |
| three (3 fingers) | 1110 | 98 % | 0.3 % | 5 % |
| ok | 0111 | 64 % (thumb-index circle is not a finger state) | 0.4 % | 0 % |
| middle finger | 0100 | 96 % | 0.3 % | 0 % |

- Thumb bit is unreliable on its own: `like` reads 10000 in 62 % and 00000 in 37 %, call 00001 54 % vs 10001 44 %, peace
  01100 53 % vs 11100 46 %. Any new rule must ignore the thumb (or use the shaka-style separate thumb test).
- Orientation variants (peace_inverted, two_up_inverted, stop_inverted) give the same signature as the upright ones, so one
  rule covers both.
- The memes `memes.js` has no home for them: peace/rock/three currently show only the face default (stare), because none
  of pointing/fist/openPalm/shaka fires. No collisions to untangle, unlike thumbs/fist.

## Recommendation (for the planner)
1. If the owner wants more hand memes, peace (V) and rock are the cheap, safe ones: 99 % recall, <1 % foreign fires, no
   look-alike clash with the five mapped gestures. Avoid middle finger (not for a shareable app) and ok (64 % recall, needs a
   thumb-tip to index-tip distance test, not just finger states).
2. Add them behind the M1 gate: extend eval-hagrid mapping (`peace`,`two_up`*→peace; `rock`→rock) and keep `three2` /
   `three_gun` in the "look-alike" bucket so precision is not misleading.
3. Assets are the real cost: the owner's 17 photos cannot be regenerated (charter non-goal), so a new meme needs either an
   owner photo or a drawn cat (`cats.js`); this is an owner decision, not a lab one.
4. Not done here: the interplay with face memes (expression beats hand, see reachability) and `think` at the chin
   would apply to new hand memes too.

Sources: HaGRID (arXiv:2206.08219), v2 test annotations as fetched by demo/fetch-hagrid.mjs.

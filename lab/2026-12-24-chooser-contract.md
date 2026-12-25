# chooser-contract: does a new meme really have to be held for 0.2 s?

## Question
`createChooser` promises a hold time (220 ms) before switching. Is that hold continuous, and does the meme a held pose
ends on depend on what was shown before?

## Method
- Code: `lab/chooser-contract/`, run against this branch's `memes.js` (no diff to origin/master in app, memes, demo, test).
- `repro.mjs`: hand-written features (fist held, jaw slightly open so `angry-fist` and `fistbump` are nearly tied).
- `variants.mjs` writes `probe.mjs` (master behaviour, counts commits whose pending window contained a non-qualifying
  frame) and `fixed.mjs` (one line: the margin branch also sets `pending = null`).
- `sim.mjs <variants> <HaGRIDv2 test annotations>`: face features of the 3 committed clips (647 frames) x real HaGRID
  hands (400 per class: like, call, fist, one, palm; aspect 0.75), 30 fps.
  A: one held hand + looping clip for 20 s, 503 runs, with i.i.d. landmark noise 0 / 2 / 4 % of hand size.
  B: 3,000 held poses, each entered from 48 different previous poses.
- Data fetched with `demo/fetch-hagrid.mjs` (pinned sha256 verified). Numbers in `output.txt`.

## Results
**1. The hold is not continuous.** When the pending meme (or another one) is ahead by less than the 0.08 margin,
`step()` returns without clearing `pending`, so its start time survives. In `repro.mjs`, one 33 ms blip, 60 s of the
steady pose, then a second one-frame blip switches the meme on that frame. With the fix it does not switch.
The real rule is: two qualifying moments at least 220 ms apart, with no frame in between where the shown meme is back
on top.

**2. It happens on real inputs once landmarks are noisy.**

| hand noise | switches master / fixed | stale commits | frames equal to the noise-free run, master / fixed |
|---|---|---|---|
| 0 % | 800 / 800 | 0 | 100 / 100 % |
| 2 % | 857 / 818 | 34 (4.0 %), 17 of 503 runs | 97.6 / 98.1 % |
| 4 % | 1049 / 901 | 131 (12.5 %), 65 of 503 runs | 93.9 / 95.9 % |

The fix is identical to master without noise, moves toward the noise-free answer with it, and passes 85/85 tests.
No test fails on master either: nothing pins this (`mutation` found the margin and holds unpinned).

**3. History dependence exists and the fix does not change it.** 315 of 3,000 held poses (10.5 %) end on a different
meme depending on the previous pose: 0 % with no hand or pointing, 12-21 % with thumbs-up, shaka, fist or palm. The
commonest sets are face-vs-hand (smile/thumbs, fistbump/smile, smile/stop, shaka/smile). This is the hysteresis working
on overlapping scores (both near 1.0, so +0.08 can never be reached); the overlap itself is the known issue from
`reachability` and `expression-vs-hand`. A hand veto on face memes is still the owner's product choice, not a chooser fix.

## Limits
- Noise is synthetic white noise on the hand only; real frame-to-frame hand jitter is unmeasured (`face-noise` measured
  about 0.001 sd on face clips), so the real-world rate of stale commits could be well below the 2 % row. The bug itself
  does not depend on the rate.
- Face and hand come from different datasets, so no face landmarks reach `handFeatures`: chin and hands-up are not
  modelled. One hand only. Three face clips. Model of the app's chooser only, no browser or phone.

## Sources
- `memes.js` `createChooser`; `test/fixtures/face/` (Hadjikhani et al. 2017, CC BY 4.0).
- HaGRID (Kapitanov et al., WACV 2024, arXiv:2206.08219, CC BY-SA 4.0).

## What the planner should do next
1. Take the one-line fix with a test (follow-up filed). It touches the same function as `stall-ghost`'s pending-stall
   fix; the two are independent and can ship together.
2. Leave the margin and hold values alone; nothing here argues for retuning them.

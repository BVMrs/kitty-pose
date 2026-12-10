# no-gesture-floor: can the M3 target "no_gesture false triggers <= 25 %" be reached from static landmarks?

## Question
`demo/thresholds.json` stores no_gesture false triggers at 0.5684 and names a 25 % M3 target. Which gestures fire on HaGRID
`no_gesture` hands, and does any cheap landmark-only gate reach 25 % without wrecking recall?

## Method
`lab/no-gesture-floor/run.mjs` (output in `output.txt`): real `handFeatures()` on the 607 `no_gesture` hands of the cached HaGRIDv2 test split
(+ the mapped classes for recall), aspect 1 (today's eval) and 0.75 (3:4 portrait, 72 % of HaGRID, per image-aspect-recall).
Then a size gate (wrist-to-middle-knuckle distance >= s) as the simplest "is this an intentional, close hand" filter. Single run, deterministic.

## Results
1. **What fires** (share of all no_gesture hands, aspect 1 / 0.75): openPalm 28.5 / 23.4, fist 18.1 / 18.9, thumbsUp 7.1 / 6.9,
   pointing 2.8 / 3.1, shaka 0.3 / 0.7. Total 56.8 / 53.0 %.
2. **Why**: by tip-vs-knuckle distance, 68.5 % of no_gesture hands are a fully open hand (11111) and another 20 % have only the thumb out
   or all curled. no_gesture is mostly "a hand that is just there", with the same landmark shape as palm/stop and fist. The label is about
   intent, which a single frame of landmarks cannot show.
3. **Even deleting openPalm entirely leaves ~30 %** (53.0 - 23.4), still above 25 %. The target is unreachable by thresholds on the
   current gesture set; at n = 607 the rate has a ~±4 pt 95 % interval, so 25 % is far outside it.
4. **Size gate is a negative result**: hand size does not separate (median wrist-MCP .092 for no_gesture vs .062-.086 for the mapped
   classes; 10-90 % ranges overlap). The gate that gets no_gesture to 28.5 % (s = .08) cuts recall to like .45, call .38, fist .25, one .31, palm .29;
   s = .10 reaches 18 % at fist .11. Every point of no_gesture bought costs at least as much recall.
5. Side numbers at aspect .75, no gate: recall like .96, call .65, fist .96, one .99, palm .79, stop .03.

## What the planner should do next
- Re-word the M3 target: no_gesture <= 25 % is not a threshold problem. Options for the owner: (a) drop it and report no_gesture as
  informational, (b) make it a temporal criterion (a gesture must hold for the 0.2 s dwell: the chooser already does this live, which static eval cannot see),
  (c) keep it and accept losing open palm. I recommend (a) or (b); `thresholds.json` should not ratchet toward an unreachable bar.
- Do not add a size/closeness gate to `handFeatures`: it trades recall 1:1 or worse.
- The 607-hand class is small: any gate on it needs the val split (more no_gesture hands) and an interval, not a point rate.

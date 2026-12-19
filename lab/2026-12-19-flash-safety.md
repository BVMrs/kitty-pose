# Can kitty pose trip the WCAG 2.3.1 "three flashes" limit?

## Question
The app swaps a large photo (up to 52 dvh square) every time the chooser commits a new meme, and `laugh-point.gif` loops. WCAG 2.3.1 (Level A) and
the Harding/Trace flash guidance: no more than 3 *general flashes* (a pair of opposing luminance changes of >=10 % of max, darker state < 0.80,
over >=25 % of a 10° field) in any 1 s. No earlier lab note covers this (grep for flash/photosensitive finds only unrelated "flicker"). Three parts:
the GIF, the photo-to-photo step, and how fast the chooser can be made to swap.

## Method (all under `lab/flash-safety/`, outputs saved next to the scripts)
- `gif.py`: per-frame relative luminance (sRGB→linear, Rec. 709) of `assets/laugh-point.gif`, whole frame and four quadrants, counting transitions that meet the WCAG test.
- `photos.py`: mean relative luminance of all 17 photo/GIF memes (128 px proxy), and every pairwise step.
- `rate.mjs`: the real `createChooser()` driven by adversarial feature streams (alternate two or three meme-triggering feature sets with every period from 1 frame
  to 1 s, at 5/10/15/30/60/120 fps, 60 s each) plus 300 s of uniformly random meme-triggering frames. Reports the minimum gap between committed swaps and the most swaps in any 1 s window.

## Results
1. **The GIF is safe.** 6 frames × 100 ms (600 ms loop). Mean luminance moves 0.264–0.276 (max step 0.012); worst quadrant steps 0.036. 0 transitions meet the 10 % rule
   in any region. At most 17 % of pixels change by >=0.1 between frames (the hand moving), never as a whole-area flash. Loop seam step 0.011.
2. **Photo-to-photo steps are large**: mean luminance spans 0.056 (wizard) to 0.638 (pop). 72 of 136 pairs differ by >=0.10, the worst 0.58 (pop↔wizard). The photo is
   far above the 25 %-of-10°-field area, so every such swap is a qualifying transition. Safety therefore rests only on the swap *rate*.
3. **Swap rate is capped by the 220 ms dwell, by design**: the fastest the real chooser can be driven is a committed swap every 233 ms (120 fps), 250 ms (60 fps),
   267 ms (30 fps), 333 ms (15 fps), 500 ms (10 fps), 800 ms (5 fps): at most 4–5 swaps in a 1 s window. Two opposing swaps make one flash, so **<= 2.5 flashes/s,
   under the limit of 3**. Random frame noise never gets near it (<= 2 swaps/s at any fps; 0–2 swaps in 300 s at 30/60 fps, because the 0.08 margin and EMA absorb it).
   Getting to 4+ swaps/s needs deliberate alternation of poses every ~250 ms.
4. Margin is thin and implicit: if the dwell were cut below ~167 ms (6 swaps/s = 3 flashes/s) the app would fail the criterion with the same photos. Nothing in code, tests or
   docs states this constraint; `0.08` margin and `220` are tuned as feel constants (see [choose-dynamics](2026-11-19-choose-dynamics.md)). The `pop` CSS animation (scale .8→1, 280 ms) does not change luminance meaningfully, and
   the return to default takes 600 ms, so it only lowers the rate.

## What the planner should do next
- Add one test in `test/` that drives `createChooser` with an alternating A/B stream at 60 fps and asserts <= 5 swaps per 1 s window (guards the dwell constant); say in a comment next to `220` that it also bounds flash rate for WCAG 2.3.1. Small, no owner decision.
- Optional (owner call): a `prefers-reduced-motion` rule that doubles the dwell and skips the pop animation; none exists for the swap rate today.
- No change to the GIF or photos is needed.

## Limits
Mean/area luminance proxies, not the full Harding pixel-wise analyser; screen brightness, red-flash rule (saturated red) and the 10° field geometry are not modelled. Photos shown as `object-fit: contain` on a dark/coloured page, so the real step includes the background, which lowers contrast vs. the proxy.

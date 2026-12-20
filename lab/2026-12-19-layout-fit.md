# layout-fit: does the meme photo fit its card on small phones?

## Question
`style.css` sizes the meme photo as `.cat.photo { width: min(92%, 52dvh) }` (a square box, `object-fit: contain`) inside a
card that is one of two `1fr` grid rows, with `overflow: hidden`. The square is bounded by the viewport height (52dvh), not
by the card's height. The card is about 25 % of dvh once the bar (96 px + safe area) and the camera row are taken off.
Does the box outgrow the card on small phones, and how much of the 17 photos is cut?

## Method
`node lab/layout-fit/model.mjs`: spec arithmetic for the grid (`1fr 1fr auto`, card `margin-top:-18px`, bar = 10+74+12+safe
bottom, safe-top padding), the 17 real photo sizes from `file assets/*`, contain-fit in the square, centred in the card,
clip = image rows outside the card, caption = absolute y 10..54. No browser is available in this lab
(no chromium on PATH), so this is a model of the CSS, **not a measurement**. Standalone dvh = full screen height is
firm; the Safari-tab dvh values (553/670/700/780/520) are my assumptions for expanded toolbars.

## Results
| device | mode | card height | photo box | photos losing >5 % height | worst | mean of photo covered by caption |
|---|---|---|---|---|---|---|
| iPhone SE 375x667 | standalone | 294 | 345 | 14/17 | fistbump 15 % | 13 % |
| iPhone 13 mini 375x812 | standalone | 334 | 345 | 0/17 | 3 % | 12 % |
| iPhone 15 390x844 | standalone | 352 | 359 | 0/17 | 2 % | 11 % |
| iPhone 15 Pro Max | standalone | 390 | 396 | 0/17 | 2 % | 10 % |
| Android 360x640 | standalone | 278 | 331 | 15/17 | 16 % | 14 % |
| any of these, Safari tab | tab (assumed) | 230-360 | 270-396 | 14/17 | 9-15 % | 11-17 % |

- On a 2024 iPhone (the charter's target) in standalone mode the box overshoots the card by 7 px or less: nothing visible is
  lost. In a Safari tab, or on a 667 px / 640 px tall phone, the box is 40-50 px taller than the card.
  Clipping is centred, so each of top and bottom loses 3-8 % of the photo's height. For portrait photos (4 at 335x597,
  lookaway, stare) and square ones that fills the box, this cuts the bottom of the picture; the top is under the caption anyway.
- The caption, absolutely positioned at the card top, always sits over the first 10-17 % of the photo (faces on the portrait
  shots). That is by design for a meme, but it shrinks the photo's usable area further on small screens.
- Cause: `min(92%, 52dvh)` caps the box by the viewport, but the card row is about 0.25 x dvh. The cap that matches the card
  would be about `card height - 18 px`, which CSS can express with a container query unit (`cqh`) on `.card`
  (`container-type: size`), or simply `52dvh -> 40dvh`.
- Caveat: the 18 px overlap, rounding of `1fr`, and the real Safari toolbar heights can move every number by about 10 px.
  The conclusion "iPhone standalone fits, short screens/tabs clip 3-8 % per end" is robust to that; the exact photo counts are not.

## What the planner should do next
1. Verify with the existing headless-Chromium harness (`demo/face-dump.mjs` helpers, as in `lab/e2e-hagrid/run.mjs`): at
   375x667 and 360x640 assert `img.getBoundingClientRect()` lies inside `.card`'s rect. Filed as a follow-up.
2. If confirmed, change `.cat.photo` to size from the card (`container-type: size` on `.card`, `width: min(92%, calc(100cqh - 20px))`)
   so no photo is clipped on any phone; the same change is needed for `.cat` (the drawn cats, `46dvh`).
3. `snap()` is unaffected: it redraws the photo itself (cover, bottom half), so shared images are not clipped by this.

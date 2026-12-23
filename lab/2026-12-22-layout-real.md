# layout-real: tall photos are cut by 27-46 % on every phone, iPhone 15 included

## Question
Does the app's layout hold at phone viewports in a real browser? `layout-fit` (2026-12-19) only modelled the CSS and
concluded that iPhones in standalone mode fit (<=3 % clip). **That conclusion is wrong.**

## Method
`lab/layout-real/measure.mjs`: headless Chromium 149 loads the unmodified `index.html` at 16 viewports (Playwright 1.49
device sizes; safe areas set through `Emulation.setSafeAreaInsetsOverride`; "app" = Home Screen, "tab" = Safari
toolbars). It renders each of the 22 memes with the same DOM as `render()` in app.js and measures how much of the drawn
image is outside the card or window, and whether the Start button can be tapped or scrolled to. Then three cumulative
CSS candidates are injected (`fix-a.css`, `fix-ab.css`, `fix-abc.css`). Tables: `master.txt`, `a.txt`, `ab.txt`, `abc.txt`.

    CHROMIUM=... node lab/layout-real/measure.mjs [--fix lab/layout-real/fix-abc.css] [--shots DIR] > out.json
    node lab/layout-real/summarize.mjs out.json

## Cause
`.cat` is a grid with `aspect-ratio: 1`, and `.cat.photo img` has `height: 100%` inside an `auto` grid track. In
Chromium the percentage does not constrain the track: the image takes the full width and its natural height, so
`object-fit: contain` does nothing. A 335x597 photo in a 359 px box is drawn 644 px tall. The card hides the rest.

## Results (master)
| views | photos cut >5 % (of 17) | worst (shocked.jpg) | drawn cats |
|---|---|---|---|
| tall portrait (iPhone 14/15/mini/Pro Max app, Pixel 7, S9+) | 7 | 42-46 % | 0-1 % |
| short portrait (SE3, SE1, iPhone tabs) | 15 | 50-52 % | 0-2 % |
| landscape (4 views) | 17 | 55-59 % | 11-19 % |

- iPhone 15 standalone: shocked, side-eye, smile, wizard lose 46 % of their height, lookaway 32 %, stare (the default
  meme) 28 %, fistbump 13 %. Screenshot check: the shocked cat's paws and lower body are gone and the photo runs under
  the button bar. A user's own tall picture goes through the same rule.
- Landscape: the camera becomes a 113-137 px strip 5-6 times as wide as tall. `crop.js` clamps the shared image to
  aspect 2, so it does not match the live view. On a 568x320 screen the Start button is 16 % visible, its centre cannot
  be tapped and the start screen cannot scroll (the app cannot be started in that orientation). At 734x343 it is 62 %
  visible. `manifest.webmanifest` asks for portrait, which does not bind a browser tab (nor, as far as I know, iOS).

## Fix candidates
| CSS | photos cut >5 % | cost |
|---|---|---|
| A: `.cat { grid-template: minmax(0,1fr) / minmax(0,1fr); min-height: 0 }` | 0 on tall portrait; 14 (max 15 %) on short; 15 in landscape | none in size |
| A+B: also size `.cat` from the card (`container-type: size`, `100cqh - 20px`) | 0 on all 16 views | median photo 362 -> 330 px (iPhone 15 app), 343 -> 280 px (15 tab) |
| A+B+C: also a short-landscape two-column grid and a scrollable start screen | 0 on all 16 views; Start reachable on all | landscape layout is new, needs the owner's eye |

- With the fix, portrait photos appear whole but narrow (186x330 instead of a cropped 359 px wide fill). That is a
  visible change of look. A `cover` crop with a per-photo focus point (see `photo-crop`) is the alternative if the
  owner prefers the filled card.
- The caption covers more of the now-smaller photo: 4-5 % -> 5-10 % of its area in portrait (12 % on SE1).
- `npm test` passes (84/84); no test covers layout, and `style.css` itself is unchanged by this work.

## Limits
- Chromium only. WebKit may resolve the percentage height differently and no iPhone was available. The owner can tell
  in seconds: make the shocked face in Safari and look for the cat's paws.
- The device sizes are emulation presets, not measured phones. Measurements use a static DOM with no camera stream.
- `100cqh` needs Safari 16 or later.

## Sources
Playwright 1.49 `deviceDescriptorsSource.json` (github.com/microsoft/playwright); CSS Grid 2 "percentage-sized
grid items" and automatic minimum size (w3.org/TR/css-grid-2); CSS Containment 3 container units (w3.org/TR/css-contain-3).

## What the planner should do next
1. Fix the photo cropping (A+B) and add a browser assertion that each meme image lies inside `.card` at 390x844 and
   375x667. This fits the M2 smoke test. Filed as a follow-up.
2. Separately decide on landscape (C, or at least a scrollable start screen). Filed as a follow-up.

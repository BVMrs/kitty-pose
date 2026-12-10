# caption-fit: do all 22 captions fit the shared meme and the live view?

Date 2026-12-09. Question: the snap squeezes text with `maxWidth = W-60` and the live caption has no wrap guard.
Does any caption get squeezed, wrap, or overflow? (Not covered by snap-crop / snap-aspect / a11y-audit.)

## Method
Fetched the real Anton TTF (fonts.gstatic.com v27, same file the app's CSS loads; not committed) and summed glyph
advances with fontTools (`lab/caption-fit/measure.py`, output `results.csv`) for each `caption` in `memes.js`,
uppercased as the app does. Shared meme: 120 px, W = 1080 (fixed by `snapCamera`'s default), stroke +14 px, limit
1020 px. Live view: 44 px, letter-spacing .02em, 2 px stroke, limit = viewport width (320 / 360 / 390 px).
Characters Anton lacks (4 emoji captions) were assumed 1 em wide.

## Results
- Widest caption is "NOT MY PROBLEM": 781 px at 120 px, i.e. 77 % of the 1020 px budget; squeeze factor 1.00 for all
  22 captions (nothing is compressed by `maxWidth`). Next: "✨ MAGIC ✨" 586, "IT'S FINE. 👍" 544.
- Live view: widest is also "NOT MY PROBLEM", 303 px at 44 px. Fits 320 px (iPhone SE 1) by 17 px, 360 and 390 with
  room. No caption wraps to two lines.
- Emoji-only captions (👀 👊 🤙) and the two emoji in magic/fine depend on the platform emoji font (Apple Color Emoji
  glyphs are ~1.2 em); even at 1.3 em "IT'S FINE. 👍" stays under 600 px / 230 px, so the conclusion holds.
- Headroom: a future caption can be about 30 % longer (~19 chars of Anton caps at 120 px) before the shared image
  squeezes it, and ~15 % longer before it wraps on a 320 px phone.

Negative result: no bug. Unverified: real emoji advance and the `-webkit-text-stroke` paint on iOS (needs a browser;
no Chromium on this runner).

## What the planner should do next
Nothing urgent. If captions are ever user-editable or localised, add a unit test using this script's budget
(chars x ~0.46 em for Anton caps; 44 px live budget = viewport width). No follow-up filed.

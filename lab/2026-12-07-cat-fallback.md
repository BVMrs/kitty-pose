# cat-fallback: is the drawn-cat fallback (cats.js) sound?

**Question.** 5 of 22 memes have no photo and render a drawn SVG cat, both in the live view and in `snap()` (SVG data
URL painted via `<img>`). Are those SVGs valid, are their part keys all defined, and does tilt push anything outside
the 200x200 viewBox, where it would be clipped in the shared meme?

**Method.** `lab/cat-fallback/audit.mjs` imports the real `MEMES` and `catSVG`, renders all 22 memes x 4 palettes (88
SVGs), checks tag balance and `undefined`/`NaN`, checks each `cat` part key against the part tables, and rotates
approximate glyph/ear/whisker boxes by `tilt` about (100,115). No rasterizer or browser is installed, so this is
geometry only, not pixels.

**Results.**
- Photoless memes: huh, sleepy, thumbs, stop, yippee (5/22). 3 of them (thumbs, stop, yippee) are hand gestures the
  HaGRID eval measures, so a thumbs-up hand gets a drawn cat while a fist gets a photo.
- 88/88 renders are balanced, with no `undefined`/`NaN`. No unknown part keys.
- No clipping: the worst case, `huh` (tilt -16, "?" at x 166..189), stays inside 0..200. The arms start at y=212 on
  purpose, to run off the bottom edge.
- Unverifiable here: the "?" and "zzz" extras (huh, sleepy) use `font-family: Anton, Impact, sans-serif`. A page's web
  fonts are not available to an SVG loaded as an image (browser behaviour as I know it, not tested), so in `snap()`
  they fall back to Impact or a generic sans, unlike the Anton caption `fontReady()` waits for. Cosmetic, and only
  checkable in a browser.

**Verdict.** Negative result: nothing to fix in the fallback. The only open item is the font point, which M2's
browser run could cover with one screenshot of `huh` and `sleepy`.

**Planner.** No new work. If a browser test is ever written, add a pixel check of the huh and sleepy snap output. The
photo-licence owner decision (open) also covers the missing photos: the 5 drawn cats are the only original artwork
(`cats.js` says "Original cat drawings").

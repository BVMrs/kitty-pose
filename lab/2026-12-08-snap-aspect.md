# snap-aspect: is the shared meme really 4:5?

**Question.** README, CHARTER §2 and docs/demos/app.md say the shutter "makes a 4:5 meme". `snap()` sizes the image from
the live `.cam` box (`crop.js` `snapCamera`) plus a fixed 675 px cat band. What shape and size does a phone get?

**Method.** `lab/snap-aspect/run.mjs` calls the real `snapCamera()` with a set of `.cam` boxes and adds the 675 px cat
band as `app.js:209` does. CSS (`style.css:15`) gives `.cam` one of two `1fr` rows, so cam height is (viewport − bar)/2;
bar height (70 or 100 px) is an assumption. No browser here, so the real `clientHeight` is unmeasured.

**Results.**
- Output is 4:5 (1080×1350) only when cam aspect is 1.6, i.e. the 0×0 fallback. Any real layout differs.
- Typical portrait phones (390×844, 393×852, 360×800, 430×932): cam ≈ square, output **1080×1705–1770, w/h 0.61–0.63**,
  21–24 % narrower than 4:5 (about 9:14.5). Small iPhone SE class (375×667): 1080×1491–1535, 0.70–0.72.
- Clamp range gives w/h 0.51 (cam 0.75 aspect, 1080×2115) to 0.89 (cam aspect 2).
- Size is 1.5–2.3 MPx, far under the iOS canvas limit (~16.7 MPx); JPEG 0.92 stays a normal share size.
- Cat band is 675/H = 36–46 % of the image; the cat shrinks relative to the face as the phone gets taller.

**Reading.** Not a bug: the app deliberately matches the live view (crop.js comment). The 4:5 claim is stale docs (the
fixed 1080×1350 layout predates the cam-aspect change). A tall 0.62 image is also past Instagram feed's 4:5 limit
(cropped or letterboxed there; stories are 9:16 = 0.56 and fit), which may matter if sharing to feeds is a goal. Unverified:
platform-specific cropping.

**Planner next.** (1) Fix the three doc lines to "about 9:14, depends on screen" (or decide on a fixed 4:5 and clamp
`camAspect` so H/W ≤ 1.25 — owner call, it changes the product). (2) If kept dynamic, add a crop.test.js case pinning
output w/h for the 390×844 layout so doc and code can't drift again. (3) M2 smoke can read the downloaded blob size.

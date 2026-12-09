# stored-prefs: what app.js does with whatever is in localStorage

**Question.** `app.js` reads `meow:palette` and `meow:scores` from localStorage with `JSON.parse` and no validation.
Can a stale, corrupt or odd stored value break rendering? (Related: custom-pics covers IndexedDB, not these keys.)

**Method.** `lab/stored-prefs/run.mjs` feeds 17 palette values (renamed palette, wrong case, empty, numbers, null,
objects, arrays, prototype names, an HTML-injection string) to the real `catSVG()` from `cats.js`. It then mirrors
the two other uses of the value in `app.js`: the swatch highlight (`k === palette`) and tap-to-cycle
(`indexOf`). It also checks the 9 plausible `meow:scores` values for truthiness.
Run: `node lab/stored-prefs/run.mjs`. The harness mirrors the app's logic rather than running `app.js`, because the
only code involved is a one-line lookup.

**Results.**
- Unknown or garbage palettes (`"blue"`, `""`, `"Ginger"`, numbers, null, objects, injection string): all 12 fall back
  to ginger, with 0 bad tokens in the SVG. The only side effect is that no swatch shows as selected. One tap on the
  cat goes to `PALETTES[0]` (ginger), so it recovers. A removed or renamed palette in a future release is harmless.
- `["ginger"]` (array that stringifies to a key) works, harmlessly.
- Inherited property names (`"toString"`, `"constructor"`, `"__proto__"`, `"hasOwnProperty"`, `"valueOf"`): the
  `PALETTES[palette] || PALETTES.ginger` fallback is bypassed because `Object.prototype` members are truthy.
  The SVG gets 19 `undefined`/`function` tokens (invalid fill colours, so a cat with default black or none fills).
  This needs someone to write the key themselves (devtools or an XSS), and the next cat tap repairs it. Not a user-reachable bug.
- `scores`: a stored string `"false"` or `"0"` (or `{}`/`[]`) turns the score panel on and ticks the checkbox. The app
  only ever writes booleans, so again only reachable by tampering.
- No input threw. No injection: the palette name is never put in HTML unescaped (only `k` from the real keys).

**Verdict.** Negative result: no user-reachable defect. Hardening that costs one line each, if the owner ever touches
this: `Object.hasOwn(PALETTES, p)` in `catSVG`, and `store.get("scores", false) === true`.

**Planner.** Nothing to schedule. Do not file an issue. Skip further persistence fuzzing; the remaining storage
risk is the IndexedDB commit (custom-pics).

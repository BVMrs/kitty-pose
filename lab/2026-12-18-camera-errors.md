# camera-errors: what the user reads when getUserMedia fails

**Question.** `start()` only special-cases `NotAllowedError`; every other camera failure shows the browser's raw `e.message`. What does the user actually see?

**Method.** Real `app.js` (imports stripped, fake DOM) with a `getUserMedia` stub that rejects with each DOMException name and the real Chrome/Safari message text I know of (10 cases). Script: `lab/camera-errors/errors.mjs` (`fixed` applies a candidate `camMsg()` mapping). Outputs in `output.txt` / `output-fixed.txt`. The messages are quoted from memory of those browsers, not captured in a browser (unverified).

**Results.**
- Only 2 of 10 cases get an app-written message. The other 8 show the engine string, for example "Requested device not found", "The object can not be found here." (Safari's NotFoundError), "Could not start video source" and "Constraints could not be satisfied". None says what to do.
- The two `NotAllowedError` cases also show the Safari-only text "Settings → Safari → Camera". That is wrong for Chrome, Firefox and installed-PWA users. The Safari path is right for iOS Safari, the charter's target.
- A `SecurityError` (the permissions-policy block you get in embedded or in-app browsers) is treated as a generic error.
- The app already recovers properly from all 10: the intro returns, the button resets and the error shows. The only gap is wording.
- A 12-line `camMsg()` maps Allowed/Security, NotFound/Overconstrained and NotReadable/Abort to actionable text. It leaves unknown errors (e.g. TypeError) as they are.

**Planner next.** Low priority and maintenance-sized. Add `camMsg()` to `app.js` plus a unit test over the error names. Needs a decision on whether the NotAllowed hint should be Safari-only. A real-device check of the NotReadable text (camera held by a call) belongs in the iPhone smoke criterion 5.

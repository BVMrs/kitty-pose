# snap-share: what happens on the shutter's share / download path when things go wrong?

**Question.** `snap()` (`app.js:204-243`) does `await fontReady()`, builds a canvas, `await img.decode()`, `await toBlob`, and only
then calls `navigator.share`. It has no re-entry guard and never checks the blob. Which realistic inputs break it?

**Method.** `node lab/snap-share/run.mjs` (output in `out.txt`) runs the real `app.js` source (imports stubbed, same approach as
[start-recovery](2026-12-08-start-recovery.md)) against a fake DOM, canvas and `navigator.share`. It logs the share and download
events with times and any unhandled rejections. No browser was used. Times are from script start (about 130 ms of setup is
included), so subtract ~130 ms for time since the tap.

## Results

| # | Scenario | Events | Verdict |
|---|---|---|---|
| 1 | Font ready, share ok | share @196 ms | fine |
| 2 | `Anton` never loads (offline first visit, blocked fonts host) | share @1684 ms | share starts ~1.5 s after the tap |
| 3 | Double tap, 150 ms apart | share, share, **download**, shared | user gets a share sheet and a stray file |
| 4 | Double tap, 30 ms apart | same | same |
| 5 | `toBlob` returns `null` | share @186 ms with a file | **a 4-byte file named `meow-x.jpg` is shared** |
| 6 | share rejects `NotAllowedError` | share, download | silent fallback to download, acceptable |
| 7 | share rejects `AbortError` (user cancels) | share only | correct |
| 8 | no `canShare` (desktop) | download | correct |

1. **Null blob is shared as a corrupt photo (5).** `canvas.toBlob` yields `null` when the canvas cannot be allocated (memory
   pressure, iOS canvas limits). `new File([null], ...)` does not throw: it stringifies to `"null"` and gives a 4-byte
   file (checked: `size 4`). `canShare` accepts it, so the user sends a broken image with no error. The snapshot is
   1.5-2.3 MPx ([snap-aspect](2026-12-08-snap-aspect.md)), well under known limits, so this is rare, but the fix is one line.
2. **No re-entry guard (3, 4).** The second tap runs a second `snap()`. Its `share` rejects with `InvalidStateError`
   (a share is already pending), which the catch treats as "share unavailable" and falls through to `a.click()`. The user
   gets the share sheet and a downloaded copy. Shutter is a big touch target, so double taps are plausible.
3. **Gesture age at share time (2).** The share call comes after `fontReady` (up to 1.5 s when the font never loads), the image
   decode and `toBlob`. Chrome and Firefox allow roughly 5 s of transient activation, so this is fine there. WebKit has
   historically rejected `navigator.share` with `NotAllowedError` after an async gap:
   [bug 197779](https://bugs.webkit.org/show_bug.cgi?id=197779) (Safari checks "processing a user gesture", not the spec's
   time window), [bug 225559](https://bugs.webkit.org/show_bug.cgi?id=225559) (standards-compliant gesture tracking) and
   [Apple forum 662629](https://developer.apple.com/forums/thread/662629) (iOS 14 failures depend on network delay). Whether a
   2024+ iPhone keeps the gesture across ~100 ms to 1.7 s of awaits is **unverified here** (charter criterion 5 is an iPhone).
   The code's fallback (download) means the failure mode is "no share sheet, a file lands in Downloads", not an error.

Also checked: the `AbortError` path and the desktop path behave correctly (6-8); no unhandled rejections in any scenario.

## What the planner should do next

- Small fix PR (one function): `if (!blob) return;` after `toBlob`; a `snapping` flag to ignore taps while a snap is in flight;
  treat `InvalidStateError` like `AbortError`.
- Reduce the delay before `share`: call `fontReady()` once at start and draw the cat part from already-decoded images, so
  `navigator.share` runs within ~100 ms of the tap. Needed only if the iPhone check shows `NotAllowedError`.
- Add to the M2 smoke test: shutter twice quickly with `navigator.share` stubbed, assert one share and zero downloads.
- Owner/browser check: on the iPhone, tap the shutter with the font blocked (airplane mode after first load) and report whether the
  share sheet or a download appears.

# ios-pwa-prior-art: known WebKit and MediaPipe issues behind the owner's iPhone check (criterion 5)

## Question
Success criterion 5 is an owner check on a 2024 iPhone in Safari with the front camera. The manifest says `"display": "standalone"`
(`manifest.webmanifest:7`), so the app can also run as a home-screen web app. Is there prior art on iOS bugs that this app can hit and that
no lab note covers? Desk research only; nothing was run on iOS (no device here), so every item is "reported", not "reproduced".

## Method
Two standard web searches (WebKit Bugzilla / Apple forums; MediaPipe GitHub issues and docs), then a grep of `app.js` and `index.html`
for the matching handlers. Search snippets only: I did not open each bug, so the bug numbers and iOS versions come from the result
titles and summaries.

## Results
Reported by others, with the app-side status checked:

| Reported issue | Source | App today |
|---|---|---|
| getUserMedia did not work at all in home-screen (standalone) apps; fixed later, but camera still fails or freezes in installed PWAs on iOS 17.4.1-17.5.1 (some devices, WKWebView only, Safari fine) | [WebKit 185448](https://bugs.webkit.org/show_bug.cgi?id=185448), [273938](https://bugs.webkit.org/show_bug.cgi?id=273938), [275527](https://bugs.webkit.org/show_bug.cgi?id=275527), [282327](https://bugs.webkit.org/show_bug.cgi?id=282327) | Manifest is `standalone`, so a user who installs the app is in the affected mode. Browser-tab Safari is not. |
| `<video>` may not play a getUserMedia stream in a PWA | [WebKit 252465](https://bugs.webkit.org/show_bug.cgi?id=252465) | `<video playsinline muted autoplay>` (`index.html:26`) is the recommended shape; no fallback if play() rejects was found by grep (not exercised). |
| Stream stops when Control Center / Notification Center is opened in standalone mode, until force-close | [WebKit 254129](https://bugs.webkit.org/show_bug.cgi?id=254129) | No track `ended`/`mute` handler (already noted in `camera-lifecycle`), so the app would sit on a frozen frame with the last meme. |
| Permission prompt reappears / stream stops on route or hash change in standalone | [WebKit 215884](https://bugs.webkit.org/show_bug.cgi?id=215884), [212040](https://bugs.webkit.org/show_bug.cgi?id=212040), [269846](https://bugs.webkit.org/show_bug.cgi?id=269846) | Not applicable: grep finds no `pushState`/hash routing. |
| GPU delegate on iOS Safari returned scrambled labels for ImageSegmenter (CPU correct); an older HandLandmarker GPU report froze the browser | [mediapipe issues](https://github.com/google-ai-edge/mediapipe/issues?q=Safari+GPU), see #6142 / #5718 / #6041 (titles only), [DEV post, anecdotal](https://dev.to/diyoraharshit52/mediapipe-on-ios-what-the-docs-leave-out-22bl) | `app.js:149-155` tries GPU then CPU only when `createFromOptions` throws. A GPU delegate that loads but returns wrong output is not caught, and the existing CPU fallback never triggers. |
| No result at all for `requestVideoFrameCallback` or front-camera `facingMode` quirks | (searches empty) | Unknown, not claimed. |

Takeaways:
1. The highest-risk iOS path is **installed (standalone) mode**, and the charter's check says only "in Safari". The owner's run could pass in a tab and fail once installed, or the reverse.
2. The one defensible code-side gap is not new: no `ended`/`mute` recovery (see `camera-lifecycle`). The WebKit reports make it more likely to matter than "phone call" alone: opening Control Center is enough in one report.
3. GPU-delegate wrong output is a plausible failure mode for the hand/face models on iOS and the fallback cannot see it. Cheap detection idea: on the first frames, run once with CPU on a still image and compare, or expose `?cpu` (already exists, `app.js:148`) in the owner's checklist so a suspicious result can be re-run in one tap.

## What the planner should do next
- Amend criterion 5 / `docs/DEMO.md` checklist: run the pose table twice, in a Safari tab and from the home screen; and once with `?cpu` if any meme looks wrong. Record iOS version.
- Follow-up (filed): handle video track `ended`/`mute` (restart prompt) and re-request the wake lock, one change covering both lab findings.
- Treat all rows above as hypotheses until a device run: iOS versions in the reports are 17.x, and the owner's 2024 iPhone may be on a later release where these are fixed.

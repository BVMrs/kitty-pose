# csp-vendor: can the strict CSP break the vendored MediaPipe at runtime? (static scan; no browser in this session)

## Question
Charter M2 (`npm run smoke`, criteria 3-4) wants a headless run with no console errors and only same-origin requests. Since #99 everything is vendored and
the CSP is `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self' blob:`. `test/csp.test.js` pins the policy text, but
nothing checks that the vendored code still *works* under it. A CSP violation would be a console error, i.e. a red smoke test on its first run.

## Method (`lab/csp-vendor/scan.mjs`)
Regex-scan `vendor/vision_bundle.mjs`, both emscripten loaders in `vendor/wasm/`, `app.js`, `sw.js` for each capability a CSP gates (eval, Function ctor,
javascript: URLs, Worker, importScripts, script elements, fetch/XHR/WebSocket/beacon, blob URLs, wasm compile, absolute URLs). Read the hits in context.
No Chromium/ffmpeg on this box (the 12-12 runs used another one), so this is static only; browser behaviour is unverified.

## Results
- **No eval, `new Function`, `javascript:`, `new Worker`, WebSocket, EventSource or sendBeacon anywhere**; no absolute http(s) URL in any of the 5 files.
- Script loading: the bundle's `Wo()` injects a `<script src=./vendor/wasm/...js crossOrigin=anonymous>` (or `importScripts` in a worker). Same origin: allowed by `script-src 'self'`.
  The `crossOrigin` attribute makes a CORS-mode request to the same origin, which the static server must answer (any normal one does; `serve()` in demo/face-dump.mjs does).
- `fetch` (model `.task`, graph) and the emscripten XHR file fallback (8 hits per loader) only take same-origin relative URLs; covered by `connect-src 'self'`.
- `WebAssembly.instantiate/compile` is covered by `'wasm-unsafe-eval'` (the SIMD feature probe in the bundle is one such call; its failure path is a caught `Bo=false`).
- `createObjectURL` (2 per loader) is emscripten's image/audio *preload plugin* (`new Blob(...)`, `new Audio`), used only for preloaded asset files with image/audio
  extensions; MediaPipe preloads none, so it is dead code here. If it ever ran, `img-src blob:` is allowed but `media-src` lacks no `blob:` either: also allowed.
- So the static answer is: **no CSP violation is expected**, and the policy has no unused loosening except `worker-src blob:` (no Worker is created; could be `'self'` only,
  cosmetic) and `style-src 'unsafe-inline'` (needed by inline style attributes set from JS, not audited here).
- Criterion 4 is now true by construction for the app's own code (earlier privacy-origins / e2e-hagrid saw Google Fonts hosts; they are gone since #99).

## What the planner should do next (M2)
1. Write the smoke test to *assert* the privacy criterion rather than log it: every `Network.requestWillBeSent` host === `127.0.0.1:<port>`, zero POSTs, and subscribe to
   `Log.entryAdded` + `securitypolicyviolation` (CDP `Audits`/`Log` domain) so a CSP block fails the run even when the app swallows it.
2. Reuse `serve/cdp/evaluate/findExe` from demo/face-dump.mjs and the hook `kittyTrace`; use the slowdown trick (e2e-hagrid "Next" 2) and judge the meme only after
   >= 20 detections; use `google-chrome` in CI as test.yml already pins; no retry-on-failure (ci-audit: retries now only hide real flakes).
3. Cheap guard worth adding to `npm test` today: run `lab/csp-vendor/scan.mjs`-style probes (no eval/Function/Worker/absolute URL in vendor JS) so a vendor bump
   (mp-upgrade to 1.3.0 is on the table) that introduces e.g. `new Function` fails in unit tests, not on a phone.

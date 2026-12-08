# shell-coverage: does sw.js precache every same-origin file the page can request?

Date 2026-12-08. Track: (d) harder checks, static. Not in INDEX before.

## Question
`sw.js` hand-lists its app shell (`SHELL`). If the list drifts from what `index.html`, `style.css`, the manifest,
`memes.js` and `app.js` actually reference, a file is missing offline, or install fails on a stale entry. Does it drift today?

## Method
`lab/shell-coverage/audit.mjs <repo-root>` collects every same-origin reference (html `href`/`src`, css `url()`,
manifest icons and start_url, `img:` in memes.js, relative imports in app.js). It compares them with the evaluated
`SHELL` literal and with the disk, and lists unreferenced assets. Run on this branch (= master content).

## Results (27 references)
- Referenced but missing on disk: 0. In SHELL but missing on disk: 0. Assets on disk that nothing references: 0.
  All 17 photos/GIF, 4 modules, css, manifest and svg icon are precached.
- Referenced but NOT precached: `icon-180.png` (apple-touch-icon) and `icon-512.png` (manifest icon), 29.8 KB and
  99.7 KB. The runtime fetch handler caches them only if a controlled page requests them while online.
- Impact is low. Browsers read these icons at add-to-home-screen time, which needs a network visit anyway, and the
  OS keeps its own copy. Offline, nothing in the page itself draws them. Only a manifest re-read offline
  (e.g. an install prompt evaluated offline) could miss the 512 icon. I did not verify this in a browser.
- The existing `test/sw.test.js` checks the SW's heavy URLs against app.js and index.html. It has no check that
  SHELL covers the references above, so a new asset or module added to memes.js/app.js but not to SHELL would pass `npm test`.
  It would only fail offline (an `addAll` of a bad entry fails install, but a missing entry fails nothing).

## Sources
Repo files only (sw.js, index.html, manifest.webmanifest, memes.js, app.js, style.css). No external sources.

## Next for the planner
- Negative result overall: shell is in sync today. The only gap is the two PNG icons (cosmetic).
- Cheap hardening: turn `audit.mjs` into a `test/sw-shell.test.js` (about 25 lines) so drift is caught in CI,
  and add the two PNGs to SHELL (and bump `V`). Filed as a follow-up.

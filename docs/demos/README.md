# Demos

In-depth pages, one per demo: what it does and why, the concepts it implements, how to run it, sample results from a
real run, and its limits. The short version (status and commands) is in [../DEMO.md](../DEMO.md).

| Demo | What it shows | Status | Page |
|---|---|---|---|
| The app (`index.html`) | Strike a pose in front of the camera, get the cat meme; everything on the device | works in headless Chromium; iPhone Safari not checked | [app.md](app.md) |
| `demo/eval-hagrid.js` | How well the hand rules in `memes.js` recognise 5 gestures on 201k real hands (HaGRIDv2) | works; --check gates regressions (D-29) | [hagrid-eval.md](hagrid-eval.md) |
| `demo/dedupe-scan.mjs` | Does the 0.3x two-hand dedupe in `memes.js` merge two real hands (palms together)? | works; finds 53 % of palm-to-palm images merged | [dedupe-scan.md](dedupe-scan.md) |
| `demo/face-dump.mjs` + `npm test` | Plays face clips into the real app as the camera, dumps what it saw, replays the dumps through the meme logic | works; 3 CC BY clips | [face-regression.md](face-regression.md) |
| `demo/offline-check.mjs` | After one online visit the app starts and detects with no network | works in Chromium; iPhone not checked | [offline-check.md](offline-check.md) |
| `demo/snap-check.mjs` | The shared meme keeps the part of the camera frame the live view shows | works in Chromium; iPhone frame size assumed | [snap-check.md](snap-check.md) |

All sample results were recorded on 2026-11-29 at commit `9ffefaa` (Linux, 3 CPU cores, no GPU, Node 22,
Chromium 149 headless). Re-run a command to refresh the numbers.

Common setup: Node 22 for everything; `ffmpeg` and Chromium for the browser demos. On Nix:
`nix-shell -p ffmpeg-headless chromium --run '<command>'` (or set `$FFMPEG` and `$CHROMIUM`). Downloaded data goes
to `~/.cache/agent-data/kitty-pose/`, never into the repo.

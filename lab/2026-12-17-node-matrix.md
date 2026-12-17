# Node version matrix: does master run on Node 20, 22 and 24?

Date: 2026-12-17. Kind: (d) harder tests.

## Question
CI's `test` job pins Node 20 (end of life since April 2026, open issue "Move CI off Node 20"); the `browser-checks` job
and the lab use 22. Do the tests, the HaGRID eval and the acceptance script behave the same on 20.20.2, 22.22.2 and 24.24.0,
so the bump is safe, and is anything Node-20-only or 24-fragile?

## Method
Official tarballs (nodejs.org latest-v20.x / v24.x) unpacked under `.agent-work/nodes/`; the Nix Node 22 was the third.
On branch `agents/lab` (master code): `node --test`, `node demo/eval-hagrid.js` (test split, 29.7k mapped hands, cached annotations),
`eval --check`, and `bash demo/acceptance.sh`. Eval stdout was md5-compared across versions. Browser scripts were not run (no Chrome here).
Also grepped all non-vendor JS for APIs newer than Node 20 (`fs.glob`, `Array.fromAsync`, Set methods, `import.meta.dirname`,
`Object.groupBy`, import attributes, `parseArgs`, `styleText`, ...): no hits in app, tests or demo scripts.

## Results
| | Node 20.20.2 | Node 22.22.2 | Node 24.24.0 |
|---|---|---|---|
| `node --test` | 76/76 pass | 76/76 pass | 76/76 pass (3.4 s) |
| eval output md5 | 66134d4e... | 66134d4e... | 66134d4e... (identical) |
| `eval --check` exit | 0 | 0 | 0 |
| acceptance.sh | AC-1..5 PASS | (as before) | AC-1..5 PASS |
| eval wall time | 10.2 s | 12.5 s | 5.7 s (timings noisy, one run each, shared host) |

No warnings, no deprecation noise in the test output on any version. The eval numbers (thumbsUp .849, shaka .537, fist .945,
pointing .989, palm+stop .503) are bit-identical, so the gate thresholds do not depend on the Node version.

## Recommendation for the planner
- Moving the `test` job from Node 20 to 22 (the LTS the browser job already uses), or a `[20, 22, 24]` matrix, is safe on today's
  code: nothing to fix first. A matrix costs ~3 s per leg; Node 24 is cheap to add as an early-warning leg.
- Not covered: the two Chrome-driven checks (need `google-chrome`; unverified on 24).
- Nothing new for followups.json; the existing "Move CI off Node 20" issue can cite this note as its evidence.

# delegate-leak: a GPU-face / GPU-hand split failure leaves an orphaned GPU face landmarker

Date 2026-12-18. Track: robustness of `app.js` start-up (same fake-browser method as model-fail / track-ended).

## Question
`modelsReady` tries delegates `["GPU","CPU"]`, creating the face then the hand landmarker in one `try`. If the GPU face
landmarker is created but the GPU hand landmarker throws (e.g. WebGL context or memory limit on a phone), the loop retries
both on CPU. What happens to the first GPU face landmarker?

## Method
`lab/delegate-leak/leak.mjs` runs the real `app.js` with stub landmarkers that count live instances (`close()` decrements) and
can be told to throw per delegate/kind. Pass `fixed` for a one-line candidate patch. Outputs: `output.txt`, `output-fixed.txt`.

## Results (current app.js)
| scenario | landmarkers alive (healthy = 2) | GPU instances alive |
|---|---|---|
| control, GPU ok | 2 | 2 |
| GPU face ok, GPU hand throws -> CPU | **3** | **1 (orphan)** |
| GPU face throws -> CPU | 2 | 0 |
| GPU face ok, GPU hand throws, CPU hand throws | 2 (app is dead) | 1 |

The `face` variable is overwritten by the CPU one, so the GPU face landmarker is unreachable but never `close()`d: its
WebGL context and GPU memory stay held for the life of the page. Nothing in app.js calls `close()` anywhere.

## Candidate fix (1 line)
In the delegate `catch`, `face?.close?.(); face = null; hand?.close?.(); hand = null;`. Result: 2/2/2 alive in the
partial-failure case (0 GPU), 0 alive after total failure.

## Caveats
Stubs only. I did not measure real MediaPipe/WebGL resource cost, and whether a real browser garbage-collects an unreferenced
landmarker's context is unverified (the MediaPipe docs say to call `close()`). Severity is probably low: it needs a rare
partial GPU failure, and the CPU fallback already works. It matters most on iOS, which has a small WebGL context budget,
and it compounds with model-fail (a retried load would leak again each attempt).

## What the planner should do next
- Bundle with the model-fail fix (same function, same retry rework): close both landmarkers in the catch.
- If a retryable `loadModels()` lands, call `close()` on any previous instances before creating new ones.
- Real-device confirmation needs a phone; not doable here.

# sw.js networkFirst: does a fetch slower than 3 s break the cache update?

Date 2026-12-07. Track: (b) simulate. Code: `lab/sw-late-waituntil/sim.mjs` (`node lab/sw-late-waituntil/sim.mjs`, no deps).
Checks the open issue "sw.js networkFirst: late e.waitUntil after a timeout fallback may throw, so slow fetches never update the cache".

## Method
The unmodified `sw.js` runs in a Node `vm` with a fake Cache API and a fake `fetch` of fixed latency (time scaled 10x down).
The fake `FetchEvent` follows the spec's "active" rule: `respondWith(p)` counts as an extend-lifetime promise, and
`waitUntil()` throws `InvalidStateError` once none is pending. One request for `app.js`, with an old copy cached.

## Results
| network latency | served | `e.waitUntil` | cache updated |
|---|---|---|---|
| 0.2, 1, 2.5 s | network | ok | yes |
| 3.5, 5, 10 s | stale cached copy (timeout at 3 s) | **throws InvalidStateError** | yes (see below) |
| 5 s, nothing cached | network | ok | yes |

- The throw is real in the model: the fetch `.then` callback runs after the timeout has already resolved the
  respondWith promise, so the event is no longer active. It surfaces as an unhandled rejection (console error) in the SW.
- **The claim "never update the cache" does not hold:** the argument `caches.open(V).then(c => c.put(req, cl))` is built
  before `waitUntil` is called, so the put still runs. What is lost is only the lifetime guarantee: the browser may
  stop the worker before the put finishes. For a small own file on a slow link that is a narrow window, not a permanent
  staleness. I did not model worker termination.
- A second consequence of the throw: `finish(r)` is skipped, harmless here because `done` is already true.

## What the planner should do next
- Re-scope the issue to low severity: "noisy unhandled rejection plus an unprotected cache write after a 3 s timeout".
- Fix is small: in the success branch, call `e.waitUntil` once, up front, with a promise that resolves when the
  network attempt settles (store a deferred), so the put is always covered; or wrap in `try/catch`.
- Add the vm test to `test/` (it needs no browser). Real-browser behaviour is unverified; M2 could throttle the network.

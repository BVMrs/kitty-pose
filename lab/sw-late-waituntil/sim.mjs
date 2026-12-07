// Run the unmodified sw.js in a vm with an ExtendableEvent that obeys the spec's "active" rule:
// waitUntil() throws InvalidStateError once no extend-lifetime promise is pending (and dispatch is over).
// respondWith(p) counts as an extend-lifetime promise. Fake clock = real timers scaled; fetch latency parameterised.
import vm from "node:vm"; import fs from "node:fs";
const src = fs.readFileSync(new URL("../../sw.js", import.meta.url), "utf8");
const TIMEOUT = 3000;
async function trial(latency, {cachedExists = true, status = 200} = {}) {
  const store = new Map(); const listeners = {};
  const key = (r) => (typeof r === "string" ? r : r.url);
  const mkCache = () => ({ put: async (r, v) => { store.set(key(r), v); }, match: async (r) => store.get(key(r)),
    addAll: async () => {}, });
  const caches = { open: async () => mkCache(), match: async (r) => store.get(key(r)), keys: async () => [], delete: async () => true };
  const scale = 1/10; // 3000 ms -> 300 ms
  const realST = setTimeout;
  const sandbox = { self: { addEventListener: (t, f) => (listeners[t] = f), clients: { claim() {} }, skipWaiting() {} },
    caches, location: { origin: "https://x.test" }, URL, Uint8Array, WebAssembly, Promise, Set, Error, Math,
    console, setTimeout: (f, ms) => realST(f, ms * scale), clearTimeout,
    fetch: (req) => new Promise((res) => realST(() => res({ ok: status < 400, status, clone() { return this; }, url: req.url }), latency * scale)) };
  vm.createContext(sandbox); vm.runInContext(src, sandbox);
  const req = { url: "https://x.test/app.js", method: "GET", mode: "no-cors" };
  if (cachedExists) store.set(req.url, { ok: true, old: true });
  let pending = 0, active = true, threw = null, responded = null;
  const settle = () => { if (--pending === 0) realST(() => { if (pending === 0) active = false; }, 0); };
  const e = { request: req,
    respondWith(p) { pending++; Promise.resolve(p).then((r) => { responded = r; }).finally(settle); },
    waitUntil(p) { if (!active) { threw = "InvalidStateError"; throw new Error("InvalidStateError"); } pending++; Promise.resolve(p).finally(settle); } };
  process.on("unhandledRejection", () => {});
  listeners.fetch(e);
  await new Promise((r) => realST(r, latency * scale + 200));
  return { latency, servedStale: !!responded?.old, cacheUpdated: !store.get(req.url)?.old, threw };
}
const rows = [];
for (const l of [200, 1000, 2500, 3500, 5000, 10000]) rows.push(await trial(l));
console.table(rows);
console.log("no cached copy, 5 s fetch:", await trial(5000, { cachedExists: false }));

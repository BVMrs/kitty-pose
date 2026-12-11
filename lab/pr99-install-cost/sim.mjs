// Runs the REAL sw.js of master and of PR #99 (self-host) in a vm against a fake Cache API and counts bytes fetched by the
// service worker itself: (A) first-visit install, (B) a later deploy that bumps V (one-line change), (C) one flaky file.
// usage: node lab/pr99-install-cost/sim.mjs <master-sw.js> <pr99-sw.js>
import vm from "node:vm";
import fs from "node:fs";
const [mPath, pPath] = process.argv.slice(2);
const ORIGIN = "https://app.test";
// Transfer bytes. PR: GitHub Pages gzips wasm/js (measured gzip -6 here; Pages sends content-encoding: gzip for
// application/wasm, checked on mozilla.github.io), .task and woff2 go raw (octet-stream compression NOT verified).
// master: jsDelivr brotli (cold-start lab, curl -I) and raw .task from Google storage.
const SIZE = [
  [/vision_wasm_nosimd_internal\.wasm/, { pr: 2865740, master: 2005451 }], [/vision_wasm_internal\.wasm/, { pr: 2869756, master: 2005451 }],
  [/vision_wasm_(nosimd_)?internal\.js/, { pr: 52402, master: 45305 }], [/vision_bundle\.mjs/, { pr: 39760, master: 33801 }],
  [/face_landmarker\.task/, { pr: 3758596, master: 3758596 }], [/hand_landmarker\.task/, { pr: 7819105, master: 7819105 }],
  [/\.woff2/, { pr: 48432, master: 48432 }], [/fonts\.googleapis/, { pr: 0, master: 4000 }],
];
function makeEnv(src, kind, store = new Map()) {
  const net = { online: true, bytes: 0, reqs: 0, failUrl: null };
  const norm = (u) => new URL(u, ORIGIN + "/").href;
  const sizeOf = (u) => { for (const [re, s] of SIZE) if (re.test(u)) return s[kind]; return 3000; };
  net.fetch = async (req) => {
    const url = typeof req === "string" ? norm(req) : req.url;
    if (!net.online) throw new TypeError("offline");
    if (net.failUrl && url.includes(net.failUrl)) { net.bytes += sizeOf(url) * 0.5; throw new TypeError("connection reset"); }
    net.bytes += sizeOf(url); net.reqs++;
    return { url, status: 200, ok: true, type: new URL(url).origin === ORIGIN ? "basic" : "cors", clone() { return this; } };
  };
  const mk = (n) => { if (!store.has(n)) store.set(n, new Map()); const m = store.get(n); return {
    async match(r) { return m.get(typeof r === "string" ? norm(r) : r.url); },
    async put(r, res) { m.set(typeof r === "string" ? norm(r) : r.url, res); },
    async add(u) { await this.addAll([u]); },
    async addAll(urls) { const rs = await Promise.all(urls.map(async (u) => [norm(u), await net.fetch(norm(u))])); for (const [u, res] of rs) m.set(u, res); } }; };
  const caches = { open: async (n) => mk(n), keys: async () => [...store.keys()], delete: async (n) => store.delete(n),
    async match(r) { const k = typeof r === "string" ? norm(r) : r.url; for (const m of store.values()) { const h = m.get(k); if (h) return h; } } };
  const handlers = {};
  const self = { addEventListener: (t, f) => (handlers[t] = f), skipWaiting() {}, clients: { claim() {} }, location: { origin: ORIGIN } };
  const ctx = vm.createContext({ self, caches, fetch: (r) => net.fetch(r), URL, location: self.location, Promise, console, WebAssembly, Uint8Array, setTimeout, clearTimeout });
  vm.runInContext(src, ctx);
  const fire = async (type) => { let p; handlers[type]({ waitUntil: (x) => (p = x) }); return p; };
  const stored = () => { let n = 0; for (const [, m] of store) for (const [u] of m) n += sizeOf(u); return n; };
  return { net, fire, store, stored };
}
const MB = (b) => (b / 1e6).toFixed(1);
const bump = (src) => src.replace(/const V = "([^"]+)"/, (_, v) => `const V = "${v}-next"`);
const out = {};
for (const [name, path, kind] of [["master", mPath, "master"], ["pr99", pPath, "pr"]]) {
  const src = fs.readFileSync(path, "utf8"), r = {};
  const a = makeEnv(src, kind);
  await a.fire("install"); await a.fire("activate");
  r.firstInstallMB = MB(a.net.bytes); r.firstInstallRequests = a.net.reqs; r.storedAfterInstallMB = MB(a.stored());
  // B: deploy that bumps V; the old SW's cache is still there when the new one installs
  const b = makeEnv(bump(src), kind, a.store);
  await b.fire("install");
  r.updateInstallMB = MB(b.net.bytes); r.peakStoredDuringUpdateMB = MB(b.stored());
  await b.fire("activate"); r.storedAfterActivateMB = MB(b.stored());
  // C: one big file's connection resets during install (fresh visitor). Does the install survive, and what was wasted?
  const c = makeEnv(src, kind);
  c.net.failUrl = "hand_landmarker.task";
  let err = null; try { await c.fire("install"); } catch (e) { err = e.message; }
  r.flakyHandModel = { installRejects: !!err, wastedMB: MB(c.net.bytes), cachedAnything: [...c.store.values()].some((m) => m.size) };
  out[name] = r;
}
console.log(JSON.stringify(out, null, 1));

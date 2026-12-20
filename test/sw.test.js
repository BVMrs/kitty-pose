// Runs the real sw.js in a vm against a fake Cache API and network, and replays one page load:
// visit 1 online (the page is NOT controlled yet, so only install/activate run), then reload offline.
// Same model as lab/offline-sw/sim.mjs on the agents/lab branch (lab/2026-11-19-offline-sw.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import fs from "node:fs";

const SRC = fs.readFileSync(new URL("../sw.js", import.meta.url), "utf8");
const V = SRC.match(/const V = "([^"]+)"/)[1];
const ORIGIN = "https://app.test";
const APP = fs.readFileSync(new URL("../app.js", import.meta.url), "utf8");
const CSS = fs.readFileSync(new URL("../style.css", import.meta.url), "utf8");
const VDIR = "vendor/";
const VENDOR_FILES = ["vision_bundle.mjs", "wasm/vision_wasm_internal.js", "wasm/vision_wasm_internal.wasm", "wasm/vision_wasm_nosimd_internal.js",
  "wasm/vision_wasm_nosimd_internal.wasm", "models/face_landmarker.task", "models/hand_landmarker.task", "fonts/anton-latin.woff2",
  "fonts/inter-latin.woff2"].map((f) => VDIR + f);
const VENDOR = VENDOR_FILES.map((f) => ORIGIN + "/" + f);

// One page load: shell, every meme photo (app.js preloads them), and the vendored MediaPipe files and fonts.
const PAGE = [["/", "navigate"], ...["/style.css", "/app.js", "/memes.js", "/cats.js", "/crop.js", "/manifest.webmanifest", "/icon.svg",
  ...fs.readdirSync(new URL("../assets", import.meta.url)).filter((f) => /\.(jpe?g|png|gif|webp)$/i.test(f)).map((f) => "/assets/" + f)].map((p) => [p, "same-origin"])]
  .map(([p, m]) => [ORIGIN + p, m])
  .concat(VENDOR.map((u) => [u, "cors"]));

function makeEnv({ timeScale = 0.01 } = {}) {
  const net = { online: true, status: {}, stall: false, log: [] };
  const store = new Map();
  const key = (r) => new URL(typeof r === "string" ? r : r.url, ORIGIN + "/").href;
  const noSearch = (u) => { const x = new URL(u); x.search = ""; return x.href; };
  const lookup = (m, r, o = {}) => o.ignoreSearch ? [...m].find(([k]) => noSearch(k) === noSearch(key(r)))?.[1] : m.get(key(r));
  const caches = {
    async open(n) {
      if (!store.has(n)) store.set(n, new Map());
      const m = store.get(n);
      return {
        async match(r, o) { return lookup(m, r, o); },
        async put(r, res) { m.set(key(r), res); },
        async addAll(urls) {
          const rs = await Promise.all(urls.map(async (u) => {
            const res = await net.fetch(u);
            if (!res.ok) throw new TypeError("addAll " + u + " -> " + res.status);
            return [key(u), res];
          }));
          for (const [u, res] of rs) m.set(u, res);
        },
      };
    },
    async keys() { return [...store.keys()]; },
    async delete(n) { return store.delete(n); },
    async match(r, o) { for (const m of store.values()) { const h = lookup(m, r, o); if (h) return h; } },
  };
  net.fetch = async (r) => {
    const url = key(r);
    net.log.push(url);
    if (!net.online) throw new TypeError("offline");
    if (net.stall) return new Promise(() => {});
    const status = net.status[url] ?? 200;
    return { url, status, ok: status >= 200 && status < 300, type: "basic", from: "net", clone() { return { ...this }; } };
  };
  const handlers = {};
  const self = { addEventListener: (t, f) => (handlers[t] = f), skipWaiting() {}, clients: { claim() {} }, location: { origin: ORIGIN } };
  const ctx = vm.createContext({ self, caches, fetch: (r) => net.fetch(r), URL, location: self.location, Promise, console,
    Uint8Array, Error, TypeError, Set, setTimeout: (f, ms) => setTimeout(f, ms * timeScale), clearTimeout });
  vm.runInContext(SRC, ctx);
  const fire = async (type) => { let p; handlers[type]({ waitUntil: (x) => (p = x) }); return p; };
  const request = async (url, mode = "cors") => {
    let p; const pending = [];
    handlers.fetch({ request: { url, method: "GET", mode }, respondWith: (x) => (p = x), waitUntil: (x) => pending.push(x) });
    if (!p) return { handled: false };
    try { const r = await p; if (!net.stall) await Promise.all(pending);   // stalled fetch: event stays open by design
      return { handled: true, status: r.status, res: r }; }
    catch (e) { return { handled: true, error: String(e.message) }; }
  };
  const cached = () => [...(store.get(V) ?? new Map()).keys()];
  return { net, store, caches, fire, request, cached, handlers };
}

const visit = async (env) => {
  const failed = [];
  for (const [u, mode] of PAGE) { const r = await env.request(u, mode); if (r.error || r.status !== 200) failed.push(u); }
  return failed;
};

test("offline works after ONE online visit: install precaches the vendored MediaPipe files, models and fonts", async () => {
  const env = makeEnv();
  await env.fire("install"); await env.fire("activate");   // visit 1: page uncontrolled, its own requests bypass the SW
  for (const u of VENDOR) assert.ok(env.cached().includes(u), "precached: " + u);
  env.net.online = false;
  assert.deepEqual(await visit(env), [], "offline reload after visit 1");
});

test("sw.js lists every vendored file that app.js and style.css use, and the files exist", () => {
  for (const f of ["./vendor/vision_bundle.mjs", "./vendor/wasm", "./vendor/models/face_landmarker.task", "./vendor/models/hand_landmarker.task"])
    assert.ok(APP.includes(`"${f}"`), "app.js uses " + f);
  for (const f of VENDOR_FILES) {
    assert.ok(SRC.includes(`"${f.slice(VDIR.length)}"`), "sw.js lists " + f);
    assert.ok(fs.existsSync(new URL("../" + f, import.meta.url)), "exists: " + f);
  }
  for (const m of CSS.matchAll(/url\(vendor\/([^)]+)\)/g)) assert.ok(SRC.includes(`"${m[1]}"`), "sw.js lists font " + m[1]);
});

test("a failed vendored file or a missing shell file fails the install (atomic precache)", async () => {
  const env = makeEnv();
  env.net.status[VENDOR[5]] = 503;
  await assert.rejects(env.fire("install"));
  const env2 = makeEnv();
  env2.net.status[ORIGIN + "/assets/wizard.jpg"] = 404;
  await assert.rejects(env2.fire("install"));
});

test("cross-origin requests are not handled by the worker", async () => {
  const env = makeEnv();
  await env.fire("install"); await env.fire("activate");
  assert.equal((await env.request("https://cdn.example/x.js")).handled, false);
});

test("vendored files are served cache-first, without touching the network", async () => {
  const env = makeEnv();
  await env.fire("install"); await env.fire("activate");
  env.net.log.length = 0;
  assert.equal((await env.request(VENDOR[5])).status, 200);
  assert.deepEqual(env.net.log, []);
});

test("a transient 404 of an own file neither replaces nor hides the cached copy", async () => {
  const env = makeEnv();
  await env.fire("install"); await env.fire("activate");
  env.net.status[ORIGIN + "/app.js"] = 404;
  assert.equal((await env.request(ORIGIN + "/app.js")).status, 200, "served the cached copy");
  delete env.net.status[ORIGIN + "/app.js"];
  env.net.online = false;
  assert.equal((await env.request(ORIGIN + "/app.js")).status, 200);
});

test("own files: network first, cached copy after the timeout on a stalled network", async () => {
  const env = makeEnv();
  await env.fire("install"); await env.fire("activate");
  const r = await env.request(ORIGIN + "/memes.js");
  assert.equal(r.res.from, "net", "online: fresh copy from the network");
  env.net.stall = true;
  const t0 = Date.now();
  const s = await env.request(ORIGIN + "/memes.js");
  assert.equal(s.status, 200);
  assert.ok(Date.now() - t0 < 1000, "fell back to the cache after the (scaled) 3 s timeout");
  assert.equal((await env.request(ORIGIN + "/?cpu", "navigate")).status, 200, "navigation with a query string uses ./");
});

test("slow network: the late response is still stored (waitUntil called up front, not after the timeout fallback)", async () => {
  const env = makeEnv();
  await env.fire("install"); await env.fire("activate");
  const url = ORIGIN + "/memes.js";
  let release;
  env.net.fetch = () => new Promise((r) => { release = () => r({ url, status: 200, ok: true, from: "late", clone() { return { ...this }; } }); });
  // like a browser: waitUntil throws once respondWith has settled and nothing else keeps the event alive
  const lifetime = []; let p, alive = true;
  env.handlers.fetch({ request: { url, method: "GET", mode: "cors" },
    respondWith: (x) => { p = x; x.then(() => { alive = lifetime.length > 0; }); },
    waitUntil: (x) => { if (!alive) throw new Error("InvalidStateError"); lifetime.push(x); } });
  assert.equal((await p).from, "net", "timeout fallback serves the precached copy");
  release();
  await Promise.all(lifetime);
  const c = await env.caches.open(V);
  assert.equal((await c.match(url)).from, "late", "the slow response replaced the cached copy");
});

test("activate deletes the previous version's cache", async () => {
  const env = makeEnv();
  await env.caches.open("kitty-v3");
  await env.fire("install"); await env.fire("activate");
  assert.deepEqual(await env.caches.keys(), [V]);
});

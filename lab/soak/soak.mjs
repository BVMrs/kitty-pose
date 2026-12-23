// usage: CHROMIUM=... node soak.mjs MODE MINUTES OUT.json SRC
//   app    real index.html?cpu, fake camera = the Y4M file SRC, untouched
//   churn  same, plus a UI action every 1.5 s (flip, settings, palette, snap, custom picture set/reset)
//   leak   positive control: same as app, but the trace hook retains ~100 kB per detection
//   detect no app: the two landmarkers called in a tight loop on the images of folder SRC (far more calls than the app makes)
// Every 30 s: force a JS GC, record JS heap, DOM nodes, listeners, RSS of the browser's process tree (ps), detection count.
import { execFileSync, spawn } from "node:child_process";
import { createServer } from "node:http";
import { createReadStream, existsSync, mkdtempSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cdp, evaluate } from "../../demo/face-dump.mjs";

const [mode, minutes, out, src] = process.argv.slice(2);
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const imgs = mode === "detect" ? readdirSync(src).sort().flatMap((c) => readdirSync(join(src, c)).sort().map((f) => `${c}/${f}`)) : [];

const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".jpg": "image/jpeg", ".wasm": "application/wasm" };
const srv = createServer((q, s) => {
  const u = decodeURIComponent(q.url.split("?")[0]).slice(1) || "index.html";
  if (u === "blank.html") { s.writeHead(200, { "content-type": "text/html" }); return s.end("<!doctype html>"); }
  const f = u.startsWith("img/") ? join(src, u.slice(4)) : join(ROOT, u);
  if (u.includes("..") || !existsSync(f) || !statSync(f).isFile()) { s.writeHead(404); return s.end(); }
  s.writeHead(200, { "content-type": MIME[extname(f)] || "application/octet-stream", "cache-control": "no-store" });
  createReadStream(f).pipe(s);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));

const hook = `(() => {
  const s = window.__s = { n: 0, gaps: [], last: 0, hands: 0, faces: 0, switches: 0, cur: "", leak: [], urls: 0, tracks: [] };
  globalThis.kittyTrace = (fr, hr, current, now) => {
    s.n++; if (s.last) s.gaps.push(now - s.last); s.last = now;
    if (hr.landmarks?.length) s.hands++; if (fr.faceBlendshapes?.length) s.faces++;
    if (current !== s.cur) { s.switches++; s.cur = current; }
    if (${mode === "leak"}) s.leak.push(new Array(12800).fill(now));
  };
  const mems = new Set();   // every WebAssembly.Memory a module exports or imports (its size never shrinks; swap cannot hide it)
  for (const name of ["instantiate", "instantiateStreaming"]) {
    const real = WebAssembly[name].bind(WebAssembly);
    WebAssembly[name] = async (src, imports) => {
      const r = await real(src, imports), inst = r.instance || r;
      for (const v of [...Object.values(inst.exports), ...Object.values(imports || {}).flatMap((m) => Object.values(m))])
        if (v instanceof WebAssembly.Memory) mems.add(v);
      return r;
    };
  }
  s.wasm = () => ({ count: mems.size, mb: [...mems].reduce((a, m) => a + m.buffer.byteLength, 0) / 1048576 });
  const make = URL.createObjectURL.bind(URL), drop = URL.revokeObjectURL.bind(URL), live = new Set();
  URL.createObjectURL = (b) => { const u = make(b); live.add(u); s.urls = live.size; return u; };
  URL.revokeObjectURL = (u) => { drop(u); live.delete(u); s.urls = live.size; };
  const gum = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (c) => { const st = await gum(c); s.tracks.push(...st.getTracks()); return st; };
  HTMLAnchorElement.prototype.click = function () { s.downloads = (s.downloads || 0) + 1; };
  Object.defineProperty(navigator, "canShare", { value: undefined });
})();`;

const tmp = mkdtempSync(join(tmpdir(), "soak-"));
const browser = spawn(process.env.CHROMIUM || "chromium", ["--headless=new", "--no-first-run", `--user-data-dir=${tmp}`,
  "--remote-debugging-port=0", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
  ...(mode === "detect" ? [] : [`--use-file-for-fake-video-capture=${resolve(src)}`]),
  "--autoplay-policy=no-user-gesture-required", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--window-size=390,844", "about:blank"],
  { stdio: ["ignore", "ignore", "pipe"] });
const port = await new Promise((r, j) => { let e = ""; browser.stderr.on("data", (d) => { e += d; const m = /DevTools listening on ws:..[^:]+:(\d+)/.exec(e); if (m) r(+m[1]); }); browser.on("close", () => j(new Error(e.slice(-300)))); });
const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === "page");
const c = await cdp(page.webSocketDebuggerUrl);
const errors = [];
c.on((m, p) => { if (m === "Runtime.exceptionThrown") errors.push(p.exceptionDetails.exception?.description || p.exceptionDetails.text); });
await Promise.all(["Runtime.enable", "Page.enable", "Performance.enable", "HeapProfiler.enable"].map((m) => c.send(m)));
await c.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
await c.send("Page.addScriptToEvaluateOnNewDocument", { source: hook });
await c.send("Page.navigate", { url: `http://127.0.0.1:${srv.address().port}/${mode === "detect" ? "blank.html" : "index.html?cpu"}` });
await sleep(1500);

if (mode === "detect") {
  await evaluate(c, `(async () => {
    const V = await import("./vendor/vision_bundle.mjs"), fs = await V.FilesetResolver.forVisionTasks("./vendor/wasm");
    const o = (p) => ({ baseOptions: { modelAssetPath: p, delegate: "CPU" }, runningMode: "VIDEO" });
    const face = await V.FaceLandmarker.createFromOptions(fs, { ...o("vendor/models/face_landmarker.task"), numFaces: 1, outputFaceBlendshapes: true });
    const hand = await V.HandLandmarker.createFromOptions(fs, { ...o("vendor/models/hand_landmarker.task"), numHands: 2 });
    const bm = [];
    for (const n of ${JSON.stringify(imgs)}) {
      const i = await createImageBitmap(await (await fetch("img/" + n)).blob());
      const cv = new OffscreenCanvas(384, 512); cv.getContext("2d").drawImage(i, 0, 0, 384, 512); bm.push(cv);
    }
    let ts = 0;
    (async () => { for (let k = 0; ; k++) {
      const img = bm[Math.floor(k / 15) % bm.length]; ts = Math.max(ts + 33, performance.now());
      globalThis.kittyTrace(face.detectForVideo(img, ts), hand.detectForVideo(img, ts), "", performance.now());
      await new Promise((r) => setTimeout(r, 0));
    } })();
  })()`);
} else {
  while (await evaluate(c, `performance.getEntriesByType("resource").filter((e) => e.name.endsWith(".task") && e.responseEnd > 0).length`) < 2) await sleep(250);
  await evaluate(c, `document.querySelector("#start").click()`);
}

const rss = () => {
  const procs = execFileSync("ps", ["-e", "-o", "pid=,ppid=,rss="], { encoding: "utf8" }).trim().split("\n")
    .map((l) => { const [pid, ppid, kb] = l.trim().split(/\s+/).map(Number); return { pid, ppid, mb: kb / 1024 }; });
  const tree = new Set([browser.pid]);
  for (let grew = true; grew; ) { grew = false; for (const p of procs) if (tree.has(p.ppid) && !tree.has(p.pid)) { tree.add(p.pid); grew = true; } }
  const mine = procs.filter((p) => tree.has(p.pid));
  return { total: mine.reduce((a, p) => a + p.mb, 0), max: Math.max(...mine.map((p) => p.mb)) };
};
const churn = [
  `document.querySelector("#flip").click()`,
  `document.querySelector("#settingsBtn").click(); document.querySelector("#closeSettings").click()`,
  `document.querySelector("#cat").click()`,
  `document.querySelector("#snap").click()`,
  `(async () => { document.querySelector("#settingsBtn").click();
     const i = document.querySelector('#pics input[data-id="stare"]'), dt = new DataTransfer();
     dt.items.add(new File([await (await fetch("icon-512.png")).blob()], "a.png", { type: "image/png" }));
     i.files = dt.files; i.dispatchEvent(new Event("change", { bubbles: true }));
     await new Promise((r) => setTimeout(r, 300)); document.querySelector('#pics [data-reset="stare"]')?.click();
     document.querySelector("#closeSettings").click(); })()`,
];
const samples = [], t0 = Date.now();
let actions = 0, next = 0;
while (Date.now() - t0 < minutes * 60e3) {
  if (mode === "churn") { await evaluate(c, churn[actions++ % churn.length]); await sleep(1500); } else await sleep(1000);
  if (Date.now() - t0 < next) continue;
  next += 30e3;
  await c.send("HeapProfiler.collectGarbage");
  const m = Object.fromEntries((await c.send("Performance.getMetrics")).metrics.map((x) => [x.name, x.value]));
  const s = await evaluate(c, `(() => { const s = window.__s, g = s.gaps.splice(0).sort((a, b) => a - b);
    return { n: s.n, gap50: Math.round(g[g.length >> 1] || 0), hands: s.hands, faces: s.faces, switches: s.switches, urls: s.urls, tracks: s.tracks.length, live: s.tracks.filter((t) => t.readyState === "live").length, downloads: s.downloads || 0, wasmMB: s.wasm().mb, wasmN: s.wasm().count }; })()`);
  const r = rss();
  const row = { t: Math.round((Date.now() - t0) / 1000), heapMB: +(m.JSHeapUsedSize / 1e6).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, rssMB: Math.round(r.total), rssMaxMB: Math.round(r.max), actions, errors: errors.length, ...s };
  samples.push(row); console.log(JSON.stringify(row));
  writeFileSync(out, JSON.stringify({ mode, samples, errors: errors.slice(0, 20) }));
}
browser.kill(); srv.close(); await sleep(1000); rmSync(tmp, { recursive: true, force: true }); process.exit(0);

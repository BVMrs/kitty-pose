// Real app.js, fake camera/models. Question: if one detectForVideo call throws, does the loop survive?
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
let src = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
if (process.argv[2] === "fixed") {   // candidate fix: wrap the per-frame work, always reschedule
  const a = src.indexOf("    const fr = face.detectForVideo"), b = src.indexOf("    frames++;");
  src = src.slice(0, a) + "    try {\n" + src.slice(a, b) + "    } catch (e) { console.warn('frame', e); }\n" + src.slice(b);
}

async function scenario(name, { throwAt, throwIn = "hand", hideShow = false, always = false }) {
  const els = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500,
    showModal() {}, close() {} };
  const video = mk("#video"); Object.assign(video, { readyState: 4, videoWidth: 640, videoHeight: 480 });
  let pendingCb = null; video.requestVideoFrameCallback = (f) => { pendingCb = f; };
  const docL = {}; let calls = 0, thrown = 0, unhandled = [];
  const det = (kind) => ({ detectForVideo: () => { calls++; if ((always ? calls >= throwAt : calls === throwAt) && kind === throwIn) { thrown++; throw new Error("detect failed"); } return {}; } });
  const g = {
    document: { querySelector: (s) => mk(s), addEventListener(t, f) { (docL[t] ??= []).push(f); }, hidden: false, documentElement: {}, createElement: () => mk("x"), fonts: { load: async () => {} }, body: { classList: { toggle() {} } } },
    navigator: { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {}, enabled: true }] }) }, userAgent: "x" },
    location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    performance, requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }),
    URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async () => { const b = new Uint8Array(10); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; },
  };
  const stubs = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceLandmarker: { createFromOptions: async () => det("face") }, HandLandmarker: { createFromOptions: async () => det("hand") } };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return {};";
  const h = (e) => unhandled.push(String(e)); process.on("unhandledRejection", h);
  await new AF(...names, body)(...vals);
  const tick = () => new Promise((r) => setTimeout(r, 15));
  await tick(); await els["#start"].listeners.click(); await tick();
  // a frame = fire the pending requestVideoFrameCallback; uncaught throw = what the browser would report as an error
  const frame = () => { const f = pendingCb; pendingCb = null; if (!f) return "no-callback"; try { f(); return "ok"; } catch (e) { return "THREW"; } };
  const res = []; let last = performance.now();
  for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, 2)); res.push(frame()); }
  if (hideShow) { g.document.hidden = true; docL.visibilitychange.forEach(f => f()); g.document.hidden = false; docL.visibilitychange.forEach(f => f()); }
  const after = []; for (let i = 0; i < 6; i++) { await new Promise(r => setTimeout(r, 2)); after.push(frame()); }
  console.log(name.padEnd(46), "frames:", res.join(","), hideShow ? "| after hide+show: " + after.join(",") : "", "| status:", JSON.stringify(els["#status"].textContent), "| detect calls", calls);
  process.off("unhandledRejection", h);
}
// detect calls: 2 per frame (face then hand)
await scenario("no fault (control)", { throwAt: -1 });
await scenario("hand detect throws once on frame 3", { throwAt: 6 });
await scenario("face detect throws once on frame 3", { throwAt: 5, throwIn: "face" });
await scenario("hand throws once, then user hides+shows app", { throwAt: 6, hideShow: true });
await scenario("hand throws on every frame from frame 3", { throwAt: 6, always: true });

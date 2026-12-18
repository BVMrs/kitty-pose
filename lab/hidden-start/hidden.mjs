// Real app.js, fake camera/DOM. Question: if the page is hidden while Start is still pending (permission prompt or model load),
// is the camera left enabled / the loop running in the background?  Usage: node lab/hidden-start/hidden.mjs [fixed]
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
const src0 = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const FIXED = process.argv[2] === "fixed";
// candidate fix: start() re-applies the page state once the camera and models are ready
const src = !FIXED ? src0 : src0.replace(`    running = true; loop();\n    try { await navigator.wakeLock`,
  `    if (document.hidden) stream.getTracks().forEach((t) => (t.enabled = false)); else { running = true; loop(); }\n    try { await navigator.wakeLock`)
  .replace(`else if (stream) { stream.getTracks().forEach((t) => (t.enabled = true)); if (face && !running)`, `else if (stream) { stream.getTracks().forEach((t) => (t.enabled = true)); if (ready && !running)`);
if (FIXED && src === src0) throw new Error("patch did not apply");

async function scenario(name, { gumMs = 5, modelMs = 5, hideAt = null, showAt = null }) {
  const els = {}; const listeners = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500, showModal() {}, close() {} };
  const video = mk("#video"); Object.assign(video, { readyState: 4, videoWidth: 640, videoHeight: 480 });
  const doc = { hidden: false, querySelector: (s) => mk(s), addEventListener: (t, f) => { listeners[t] = f; }, documentElement: {}, createElement: () => mk("x"),
    fonts: { load: async () => {} }, body: { classList: { toggle() {} } } };
  const tracks = []; let detects = 0, wake = 0, rvfc = [];
  const setHidden = (h) => { doc.hidden = h; listeners.visibilitychange(); };
  video.requestVideoFrameCallback = (f) => { rvfc.push(f); };
  const g = {
    document: doc,
    navigator: { mediaDevices: { getUserMedia: async () => { await new Promise((r) => setTimeout(r, gumMs));
      const t = { live: true, enabled: true, stop() { this.live = false; } }; tracks.push(t); return { getTracks: () => [t] }; } },
      wakeLock: { request: async () => { if (!doc.hidden) wake++; } }, userAgent: "x" },
    location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    performance, requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }),
    URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async () => { const b = new Uint8Array(10); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; },
  };
  const det = () => ({ detectForVideo: () => { detects++; return {}; } });
  const stubs = { FilesetResolver: { forVisionTasks: () => new Promise((r) => setTimeout(() => r({}), modelMs)) }, FaceLandmarker: { createFromOptions: async () => det() }, HandLandmarker: { createFromOptions: async () => det() } };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return {};";
  await new AF(...names, body)(...vals);
  const tick = (ms) => new Promise((r) => setTimeout(r, ms));
  const t0 = Date.now(); els["#start"].listeners.click();
  if (hideAt !== null) setTimeout(() => setHidden(true), hideAt);
  if (showAt !== null) setTimeout(() => setHidden(false), showAt);
  await tick(150);
  // while hidden the browser fires no rVFC; run any queued callback only if the page is visible
  const hiddenNow = doc.hidden; const queued = rvfc.length;
  // frames the browser would deliver: simulate 5 frames only when visible
  for (let i = 0; i < 5 && !doc.hidden; i++) { const q = rvfc; rvfc = []; q.forEach((f) => f()); await tick(2); }
  const t = tracks.at(-1);
  console.log(name.padEnd(46), "| page hidden:", String(hiddenNow).padEnd(5), "| camera track enabled:", String(t?.enabled).padEnd(5), "| loop armed:", queued > 0 ? "yes" : "no ", "| intro hidden:", els["#intro"].hidden, "| wake lock granted:", wake, "| detections:", detects);
}
console.log(FIXED ? "== candidate fix ==" : "== current app.js ==");
await scenario("A visible throughout (control)", {});
await scenario("B hidden during permission prompt (gUM 60ms)", { gumMs: 60, hideAt: 20 });
await scenario("C hidden during model load, stays hidden", { gumMs: 5, modelMs: 80, hideAt: 30 });
await scenario("D hidden during model load, back before ready", { gumMs: 5, modelMs: 80, hideAt: 20, showAt: 50 });
await scenario("E hidden in permission prompt, back after ready", { gumMs: 60, modelMs: 5, hideAt: 20, showAt: 120 });
await scenario("F hidden in prompt, never back", { gumMs: 60, hideAt: 20 });
process.exit(0);

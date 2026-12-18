// Real app.js, fake camera/DOM. Question: when the camera track ends mid-session (call, other app, unplug), what does the app do? Old question: if the page is hidden while Start is still pending (permission prompt or model load),
// is the camera left enabled / the loop running in the background?  Usage: node lab/track-ended/hidden.mjs [fixed]
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
const src0 = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const FIXED = process.argv[2] === "fixed";
// candidate fix: start() re-applies the page state once the camera and models are ready
const hook = `    running = true; loop();
    try { await navigator.wakeLock`;
const fix = `    stream.getVideoTracks?.()[0]?.addEventListener("ended", () => { running = false; $("#intro").hidden = false; $("#introErr").textContent = "camera stopped"; $("#start").disabled = false; $("#start").textContent = "Start the camera"; });
` + hook;
const src = FIXED ? src0.replace(hook, fix) : src0;
if (FIXED && src === src0) throw new Error("patch did not apply");


async function scenario(name, { rvfc: hasRvfc }) {
  const els = {}; const listeners = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500, showModal() {}, close() {} };
  const video = mk("#video"); Object.assign(video, { readyState: 4, videoWidth: 640, videoHeight: 480 });
  const doc = { hidden: false, querySelector: (s) => mk(s), addEventListener: (t, f) => { listeners[t] = f; }, documentElement: {}, createElement: () => mk("x"),
    fonts: { load: async () => {} }, body: { classList: { toggle() {} } } };
  let detects = 0, rq = [], raf = [], track;
  let frozen = false;
  // a live video delivers a frame callback every ~5 ms; a frozen one (track ended) never does
  if (hasRvfc) video.requestVideoFrameCallback = (f) => { rq.push(f); };
  const g = {
    document: doc,
    navigator: { mediaDevices: { getUserMedia: async () => { const ls = {};
      track = { enabled: true, stop() {}, addEventListener(t, f) { ls[t] = f; }, end() { frozen = true; ls.ended?.(); } };
      return { getTracks: () => [track], getVideoTracks: () => [track] }; } }, wakeLock: { request: async () => {} }, userAgent: "x" },
    location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    performance, requestAnimationFrame: (f) => { raf.push(f); }, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }),
    URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async () => { const b = new Uint8Array(10); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; },
  };
  const det = () => ({ detectForVideo: () => { detects++; return {}; } });
  const stubs = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceLandmarker: { createFromOptions: async () => det() }, HandLandmarker: { createFromOptions: async () => det() } };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return {};";
  await new AF(...names, body)(...vals);
  const tick = (ms) => new Promise((r) => setTimeout(r, ms));
  // browser model: rVFC fires only while frames flow; rAF fires every tick regardless
  const pump = async (n) => { for (let i = 0; i < n; i++) { if (!frozen) { const q = rq; rq = []; q.forEach((f) => f()); } const a = raf; raf = []; a.forEach((f) => f()); await tick(3); } };
  els["#start"].listeners.click();
  await tick(30); await pump(10);
  const before = detects; track.end(); await tick(5);
  const d0 = detects; await pump(40);
  const loopAlive = detects - d0;
  console.log(name.padEnd(34), "| detections/40 ticks after track ended:", String(loopAlive).padEnd(3), "| intro shown again:", String(els["#intro"].hidden === false).padEnd(5), "| error text:", JSON.stringify(mk("#introErr").textContent), "| detections before:", before);
}
console.log(FIXED ? "== candidate fix ==" : "== current app.js ==");
await scenario("A rVFC browser (iOS Safari 15.4+)", { rvfc: true });
await scenario("B rAF-only fallback", { rvfc: false });
process.exit(0);

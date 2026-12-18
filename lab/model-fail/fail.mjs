// Real app.js, fake camera/DOM. Question: if the model download/creation fails (offline blip, 404, both delegates throw),
// what state is the app left in, and can the user recover with the "Start the camera" button without reloading?
// Usage: node lab/model-fail/fail.mjs [fixed]
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
const src0 = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const FIXED = process.argv[2] === "fixed";
function patch(s) {
  if (!FIXED) return s;
  const r = (a, b) => { if (!s.includes(a)) throw new Error("patch miss: " + a); s = s.replace(a, b); };
  // 1) modelsReady becomes retryable: a failed attempt is forgotten
  r("const modelsReady = (async () => {", "let modelsReady = null;\nconst loadModels = () => modelsReady ??= (async () => {");
  r('throw new Error("could not load the models");\n})();\nmodelsReady.catch(() => {});',
    'throw new Error("could not load the models");\n})().catch((e) => { modelsReady = null; got = 0; throw e; });\nloadModels().catch(() => {});');
  r("const delegate = await modelsReady;", "const delegate = await loadModels();");
  r("modelsReady.catch(() => {}).finally(", "loadModels().catch(() => {}).finally(");
  // 2) a failed start releases the camera
  r('  } catch (e) {\n    $("#intro").hidden = false;', '  } catch (e) {\n    stream?.getTracks().forEach((t) => t.stop()); stream = null; video.srcObject = null;\n    $("#intro").hidden = false;');
  return s;
}
const src = patch(src0);

async function scenario(name, failFetches) {
  const els = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500, showModal() {}, close() {} };
  const video = mk("#video"); Object.assign(video, { readyState: 4, videoWidth: 640, videoHeight: 480 });
  const doc = { hidden: false, querySelector: (s) => mk(s), addEventListener() {}, documentElement: {}, createElement: () => mk("x"),
    fonts: { load: async () => {} }, body: { classList: { toggle() {} } } };
  let detects = 0, rq = [], tracks = [], fetchCalls = 0, failLeft = failFetches;
  video.requestVideoFrameCallback = (f) => { rq.push(f); };
  const g = {
    document: doc,
    navigator: { mediaDevices: { getUserMedia: async () => { const t = { enabled: true, live: true, stop() { this.live = false; } }; tracks.push(t); return { getTracks: () => [t] }; } }, wakeLock: { request: async () => {} }, userAgent: "x" },
    location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    performance, requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }),
    URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async () => { fetchCalls++; if (failLeft > 0) { failLeft--; throw new TypeError("Failed to fetch"); }
      const b = new Uint8Array(10); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; },
  };
  const det = () => ({ detectForVideo: () => { detects++; return {}; } });
  const stubs = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceLandmarker: { createFromOptions: async () => det() }, HandLandmarker: { createFromOptions: async () => det() } };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return {};";
  await new AF(...names, body)(...vals);
  const tick = (ms) => new Promise((r) => setTimeout(r, ms));
  const pump = async (n) => { for (let i = 0; i < n; i++) { const q = rq; rq = []; q.forEach((f) => f()); await tick(3); } };
  await tick(20);                                        // page-load model fetch has already failed (or not)
  els["#start"].listeners.click(); await tick(40);
  const live1 = tracks.filter((t) => t.live).length;
  const msg1 = mk("#introErr").textContent;
  console.log(`${name}\n  tap 1: intro shown=${!mk("#intro").hidden} err=${JSON.stringify(msg1)} live camera tracks=${live1} fetches=${fetchCalls}`);
  els["#start"].listeners.click(); await tick(40); await pump(10);   // network is back by now (failLeft is spent)
  console.log(`  tap 2 (network back): intro shown=${!mk("#intro").hidden} running detections=${detects} live tracks=${tracks.filter((t) => t.live).length} fetches=${fetchCalls} err=${JSON.stringify(mk("#introErr").textContent)}`);
}
console.log(FIXED ? "== candidate fix ==" : "== current app.js ==");
await scenario("A models fail once (offline blip at page load: 2 model fetches fail)", 2);
await scenario("C models still down at tap 1 (4 fetches fail), back at tap 2", 4);
await scenario("B no failure (control)", 0);
process.exit(0);

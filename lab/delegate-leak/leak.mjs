// Real app.js, stub landmarkers that count live instances (close() decrements). Question: when the GPU delegate works for the
// face model but throws for the hand model, modelsReady retries both on CPU. What happens to the first (GPU) face landmarker?
// Usage: node lab/delegate-leak/leak.mjs [fixed]
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
let src = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const FIXED = process.argv[2] === "fixed";
if (FIXED) {
  const a = "    } catch (e) { console.warn(\"delegate\", delegate, e); }";
  if (!src.includes(a)) throw new Error("patch miss");
  src = src.replace(a, "    } catch (e) { console.warn(\"delegate\", delegate, e); face?.close?.(); face = null; hand?.close?.(); hand = null; }");
}
async function scenario(name, failOn) {   // failOn: Set of "GPU:Hand" etc.
  const els = {};
  const mk = (id) => els[id] ??= { id, hidden: false, textContent: "", innerHTML: "", dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, style: {},
    addEventListener() {}, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, showModal() {}, close() {} };
  const doc = { hidden: false, querySelector: (s) => mk(s), addEventListener() {}, documentElement: {}, createElement: () => mk("x"), fonts: { load: async () => {} }, body: { classList: { toggle() {} } } };
  let live = 0, peakGpu = 0, gpuLive = 0;
  const make = (kind) => async (fs, o) => {
    const d = o.baseOptions.delegate;
    if (failOn.has(`${d}:${kind}`)) throw new Error(`${d} ${kind} unsupported`);
    live++; if (d === "GPU") gpuLive++; peakGpu = Math.max(peakGpu, gpuLive);
    return { detectForVideo: () => ({}), close() { live--; if (d === "GPU") gpuLive--; } };
  };
  const g = { document: doc, navigator: { userAgent: "x" }, location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    performance, requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }),
    URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async () => { const b = new Uint8Array(10); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; } };
  const stubs = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceLandmarker: { createFromOptions: make("Face") }, HandLandmarker: { createFromOptions: make("Hand") } };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return {};";
  await new AF(...names, body)(...vals);
  await new Promise((r) => setTimeout(r, 50));
  console.log(`${name}: landmarkers alive=${live} (a healthy app needs 2), GPU instances still alive=${gpuLive}`);
}
console.log(FIXED ? "== candidate fix ==" : "== current app.js ==");
await scenario("control: GPU ok", new Set());
await scenario("GPU Face ok, GPU Hand throws -> CPU", new Set(["GPU:Hand"]));
await scenario("GPU Face throws -> CPU (nothing to leak)", new Set(["GPU:Face"]));
await scenario("GPU Face ok, GPU Hand throws, CPU Hand throws (total failure)", new Set(["GPU:Hand", "CPU:Hand"]));
process.exit(0);

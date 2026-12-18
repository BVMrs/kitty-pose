// Real app.js start() with a fake getUserMedia that rejects with each DOMException a browser can raise.
// Prints what the user reads in #introErr. Usage: node lab/camera-errors/errors.mjs [fixed]
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
let src = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const FIXED = process.argv[2] === "fixed";
if (FIXED) {
  const a = /\$\("#introErr"\)\.textContent = .*\n/;
  if (!a.test(src)) throw new Error("patch miss");
  src = src.replace(a, `$("#introErr").textContent = "⚠️ " + camMsg(e);\n`) + `
function camMsg(e) {
  switch (e?.name) {
    case "NotAllowedError": case "SecurityError": return "camera access was blocked. Allow it for this site in your browser's settings (Safari: Settings → Safari → Camera), then try again.";
    case "NotFoundError": case "OverconstrainedError": return "no camera was found on this device.";
    case "NotReadableError": case "AbortError": return "the camera is busy or could not start. Close other apps that use it (calls, other tabs), then try again.";
    default: return e?.message || String(e);
  }
}`;
}
const cases = [
  ["NotAllowedError", "Permission denied"], ["NotAllowedError", "The request is not allowed by the user agent or the platform in the current context."],
  ["NotFoundError", "Requested device not found"], ["NotFoundError", "The object can not be found here."],
  ["NotReadableError", "Could not start video source"], ["NotReadableError", "Failed to allocate videosource"],
  ["OverconstrainedError", "Constraints could not be satisfied"], ["AbortError", "Starting videoinput failed"],
  ["SecurityError", "Permission denied by permissions policy"], ["TypeError", "Failed to execute 'getUserMedia' on 'MediaDevices'"],
];
async function run(name, msg) {
  const els = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, classList: { toggle() {}, add() {}, remove() {} }, style: {},
    addEventListener() {}, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, showModal() {}, close() {} };
  const doc = { hidden: false, querySelector: (s) => mk(s), addEventListener() {}, documentElement: {}, createElement: () => mk("x"), fonts: { load: async () => {} }, body: { classList: { toggle() {} } } };
  const g = { document: doc, navigator: { userAgent: "x", mediaDevices: { getUserMedia: async () => { const e = new Error(msg); e.name = name; throw e; } } }, location: { search: "" },
    localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) }, performance, requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }),
    matchMedia: () => ({ matches: false }), URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async () => ({ ok: false }) };
  const stubs = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceLandmarker: { createFromOptions: async () => ({}) }, HandLandmarker: { createFromOptions: async () => ({}) } };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return { start };";
  const { start } = await new AF(...names, body)(...vals);
  await start();
  console.log(`${name.padEnd(21)} | ${els["#introErr"].textContent}`);
}
console.log(FIXED ? "== candidate ==" : "== current app.js ==");
for (const [n, m] of cases) await run(n, m);
process.exit(0);

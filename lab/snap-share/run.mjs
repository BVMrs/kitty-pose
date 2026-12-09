// Real app.js snap() against a fake DOM/canvas/navigator.share. Counts shares, downloads, unhandled rejections.
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
const src = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");

async function scenario(name, o) {
  const ev = [], t0 = performance.now(), T = () => Math.round(performance.now() - t0);
  const els = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {}, classList: { toggle() {}, add() {}, remove() {} },
    style: {}, addEventListener(t, f) { this.listeners[t] = f; }, getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
    play: async () => {}, clientWidth: 390, clientHeight: 500, readyState: 4, videoWidth: 720, videoHeight: 1280, showModal() {}, close() {} };
  let sharing = 0;
  const nav = { mediaDevices: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) }, userAgent: "x",
    canShare: "canShare" in o ? o.canShare : () => true,
    share: async (d) => { ev.push(`share@${T()}`); if (o.shareErr) { await new Promise((r) => setTimeout(r, 5)); const e = new Error("x"); e.name = o.shareErr; throw e; }
      if (sharing) { const e = new Error("pending"); e.name = "InvalidStateError"; throw e; }
      sharing++; await new Promise((r) => setTimeout(r, o.shareMs ?? 300)); sharing--; ev.push("shared"); } };
  const doc = { querySelector: (s) => mk(s), addEventListener() {}, hidden: false, documentElement: {}, body: { classList: { toggle() {} } },
    fonts: { load: () => new Promise((r) => o.fontMs != null && setTimeout(r, o.fontMs)) },
    createElement: (tag) => tag === "canvas" ? { getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), toBlob: (cb) => setTimeout(() => cb(o.nullBlob ? null : new Blob(["x"])), o.blobMs ?? 20) }
      : { click() { ev.push("download"); }, set href(v) {}, get href() { return "blob:x"; } } };
  const g = { document: doc, navigator: nav, location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) }, performance,
    requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }), URL: { createObjectURL: () => "blob:x", revokeObjectURL() {} },
    Image: class { set src(v) {} decode() { return new Promise((r) => setTimeout(r, o.decodeMs ?? 5)); } }, URLSearchParams, setTimeout, File, Blob, console: { warn() {}, info() {}, log() {} },
    fetch: async () => { const b = new Uint8Array(100); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; } };
  const stubs = [{ forVisionTasks: async () => ({}) }, { createFromOptions: async () => ({ detectForVideo: () => ({}) }) }, { createFromOptions: async () => ({ detectForVideo: () => ({}) }) }];
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), ...stubs, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return {};";
  const un = []; const h = (e) => un.push(`${e.name}: ${e.message}`); process.on("unhandledRejection", h);
  await new AF(...names, body)(...vals);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await wait(30);
  els["#start"].listeners.click(); await wait(100);       // fake models resolve -> running = true
    await o.go(els["#snap"].listeners.click, wait);
  await wait(300);
  process.off("unhandledRejection", h);
  console.log(`${name.padEnd(38)} events=[${ev.join(", ")}] unhandled=${JSON.stringify(un)}`);
}

await scenario("1 baseline (font ready, share ok)", { fontMs: 0, go: (c) => c() });
await scenario("2 font never loads (offline, no Anton)", { fontMs: null, go: (c) => c() });
await scenario("3 double tap 150 ms apart", { fontMs: 0, go: async (c, w) => { c(); await w(150); c(); } });
await scenario("4 double tap 30 ms apart", { fontMs: 0, go: async (c, w) => { c(); await w(30); c(); } });
await scenario("5 toBlob returns null", { fontMs: 0, nullBlob: true, go: (c) => c() });
await scenario("6 share NotAllowedError (activation)", { fontMs: 0, shareErr: "NotAllowedError", go: (c) => c() });
await scenario("7 share AbortError (user cancel)", { fontMs: 0, shareErr: "AbortError", go: (c) => c() });
await scenario("8 canShare absent (desktop)", { fontMs: 0, canShare: undefined, go: (c) => c() });

// Real app.js, fake camera/models. Question: does hide+show leave TWO frame loops running (pending rVFC callback + visibilitychange loop())?
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
let src = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
if (process.argv[2] === "fixed") {   // candidate fix: a generation token, so a stale callback exits
  src = src.replace("function loop() {\n  if (!running) return;","let gen = 0;\nfunction loop(g = ++gen) {\n  if (!running || g !== gen) return;").replace(/requestVideoFrameCallback\(loop\)/, "requestVideoFrameCallback(() => loop(g))").replace("requestAnimationFrame(loop)", "requestAnimationFrame(() => loop(g))");
}

async function scenario(name, { hidden = 0, fireWhileHidden = false, cycles = 1 }) {
  const els = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500,
    showModal() {}, close() {} };
  const video = mk("#video"); Object.assign(video, { readyState: 4, videoWidth: 640, videoHeight: 480 });
  const pend = []; video.requestVideoFrameCallback = (f) => { pend.push(f); };
  const docL = {}; let calls = 0, thrown = 0, unhandled = [];
  const det = (kind) => ({ detectForVideo: () => { calls++; if (false) { thrown++; throw new Error("detect failed"); } return {}; } });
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
  // one video frame = the browser fires every callback registered so far (each re-registers itself)
  const frame = () => { const fs_ = pend.splice(0); const c0 = calls; for (const f of fs_) f(); return { loops: fs_.length, detects: (calls - c0) / 2 }; };
  const before = []; for (let i = 0; i < 3; i++) { await new Promise(r => setTimeout(r, 2)); before.push(frame()); }
  // user switches app and returns; browsers do not fire rVFC while the page is hidden, so the queued callback survives
  for (let c = 0; c < cycles - 1; c++) { g.document.hidden = true; docL.visibilitychange.forEach(f => f()); g.document.hidden = false; docL.visibilitychange.forEach(f => f()); }
  g.document.hidden = true; docL.visibilitychange.forEach(f => f());
  if (fireWhileHidden) await new Promise(r => setTimeout(r, 2)), frame();   // callback fires once while hidden -> sees running=false, drops
  await new Promise(r => setTimeout(r, hidden));
  g.document.hidden = false; docL.visibilitychange.forEach(f => f());
  const after = []; for (let i = 0; i < 5; i++) { await new Promise(r => setTimeout(r, 2)); after.push(frame()); }
  const fmt = (a) => a.map(x => x.loops + "L/" + x.detects + "d").join(" ");
  console.log(name.padEnd(52), "before:", fmt(before), "| after show:", fmt(after));
  process.off("unhandledRejection", h);
}
await scenario("hide+show, queued callback survives hidden period", {});
await scenario("hide+show, callback fires once while hidden (dies)", { fireWhileHidden: true });
await scenario("5 quick hide+show cycles", { cycles: 5 });

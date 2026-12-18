// Real app.js, fake camera. Question: what does the #flip button do when getUserMedia fails or is tapped twice quickly?
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
const src0 = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8").replace(/^import .*$/gm, "");
const FIXED = process.argv[2] === "fixed";
// candidate fix: flip only commits `facing` once the new stream is live; a newer call supersedes an older one; failure keeps the old camera
const src = !FIXED ? src0 : src0
  .replace(/async function startCamera\(\) \{[\s\S]*?\n\}\n/, `let camSeq = 0;
async function startCamera(want = facing) {
  const my = ++camSeq;
  const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: want, width: { ideal: 1280 }, height: { ideal: 720 } } });
  if (my !== camSeq) { s.getTracks().forEach((t) => t.stop()); return; }
  stream?.getTracks().forEach((t) => t.stop());
  stream = s; facing = want;
  video.srcObject = stream;
  await video.play();
  document.body.classList.toggle("mirror", facing === "user");
}
`)
  .replace(/\$\("#flip"\)\.addEventListener\([\s\S]*?\n/, `$("#flip").addEventListener("click", async () => { const w = facing === "user" ? "environment" : "user"; if (running) { try { await startCamera(w); } catch (e) { setStatus("no " + (w === "user" ? "front" : "back") + " camera"); } } else facing = w; });\n`);

async function scenario(name, { rejectModes = [], doubleTap = false, delayMs = 5 }) {
  const els = {}, bodyClass = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500, showModal() {}, close() {} };
  const video = mk("#video"); Object.assign(video, { readyState: 4, videoWidth: 640, videoHeight: 480 });
  const streams = []; let unhandled = [];
  const g = {
    document: { querySelector: (s) => mk(s), addEventListener() {}, hidden: false, documentElement: {}, createElement: () => mk("x"), fonts: { load: async () => {} },
      body: { classList: { toggle: (c, on) => { bodyClass[c] = on; } } } },
    navigator: { mediaDevices: { getUserMedia: async (c) => {
      const mode = c.video.facingMode; await new Promise((r) => setTimeout(r, delayMs));
      if (rejectModes.includes(mode)) { const e = new Error("no camera"); e.name = "OverconstrainedError"; throw e; }
      const s = { mode, live: true, getTracks() { return [{ stop: () => { s.live = false; }, enabled: true }]; } }; streams.push(s); return s; } }, userAgent: "x" },
    location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    performance, requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }),
    URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async () => { const b = new Uint8Array(10); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; },
  };
  const det = () => ({ detectForVideo: () => ({}) });
  const stubs = { FilesetResolver: { forVisionTasks: async () => ({}) }, FaceLandmarker: { createFromOptions: async () => det() }, HandLandmarker: { createFromOptions: async () => det() } };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return { get facing() { return facing; } };";
  const h = (e) => unhandled.push(e.name || String(e)); process.on("unhandledRejection", h);
  const app = await new AF(...names, body)(...vals);
  const tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
  await tick(); await els["#start"].listeners.click(); await tick();
  const click = els["#flip"].listeners.click;
  const before = streams.length;
  click(); if (doubleTap) { await tick(1); click(); }
  await tick(80);
  const live = streams.filter((s) => s.live).map((s) => s.mode);
  console.log(name.padEnd(40), "| live streams:", JSON.stringify(live), "| video shows:", video.srcObject?.mode, video.srcObject?.live ? "(live)" : "(STOPPED)",
    "| facing var:", app.facing, "| mirror class:", bodyClass.mirror, "| status:", JSON.stringify(els["#status"].textContent), "| unhandled:", unhandled.length ? unhandled.join(",") : "none");
  process.off("unhandledRejection", h);
}
await scenario("single flip, rear camera works", {});
await scenario("single flip, rear camera missing", { rejectModes: ["environment"] });
await scenario("double tap (flip, flip back), 5 ms gUM", { doubleTap: true });
await scenario("double tap, slow gUM 40 ms", { doubleTap: true, delayMs: 40 });

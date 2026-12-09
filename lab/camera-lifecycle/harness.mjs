// Runs the REAL app.js (imports stubbed) against a fake DOM/camera/network to test start() and flip recovery.
import fs from "node:fs";
const src0 = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const src = src0.replace(/^import .*$/gm, "");   // drop imports; supplied as params below
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";

export async function run(scenario) {
  const log = [];
  const els = {};
  const mk = (id) => els[id] ??= { id, hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500, readyState: 0,
    showModal() {}, close() {} };
  const net = { up: !!scenario.netUp };
  const tracks = [];
  const docL = {};
  const wl = { requests: 0, held: false };
  const wakeLock = { request: async () => { wl.requests++; wl.held = true; return { release() { wl.held = false; } }; } };
  const mkStream = () => { const t = { live: true, enabled: true, stop() { this.live = false; } }; tracks.push(t); return { getTracks: () => [t] }; };
  const g = {
    document: { querySelector: (s) => mk(s), addEventListener(t, f) { (docL[t] ??= []).push(f); }, hidden: false, documentElement: {}, createElement: () => mk("x"), fonts: { load: async () => {} }, body: { classList: { toggle() {} } } },
    navigator: { wakeLock, mediaDevices: { getUserMedia: async () => { if (scenario.camFail?.()) { const e = new Error("no cam"); e.name = "NotFoundError"; throw e; } log.push("gUM"); return mkStream(); } }, userAgent: "x" },
    location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    performance, requestAnimationFrame() {}, //RAF
    getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }),
    URL, Image: class { set src(v) {} decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout, console: { warn() {}, info() {}, log() {} },
    fetch: async (u) => { if (!net.up) throw new TypeError("Failed to fetch"); const b = new Uint8Array(100); let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: b }) }) } }; },
  };
  let creates = 0;
  const stubs = {
    FilesetResolver: { forVisionTasks: async (u) => { if (!net.up) throw new TypeError("Failed to fetch"); return {}; } },
    FaceLandmarker: { createFromOptions: async () => (creates++, { detectForVideo: () => ({}) }) },
    HandLandmarker: { createFromOptions: async () => ({ detectForVideo: () => ({}) }) },
  };
  const names = [...Object.keys(g), "FilesetResolver", "FaceLandmarker", "HandLandmarker", "MEMES", "createChooser", "handFeatures", "faceFeatures", "catSVG", "PALETTES", "snapCamera"];
  const vals = [...Object.values(g), stubs.FilesetResolver, stubs.FaceLandmarker, stubs.HandLandmarker, MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera];
  const AF = Object.getPrototypeOf(async function () {}).constructor;
  const body = src.replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "") + "\n;return {};";
  const unhandled = []; const h = (e) => unhandled.push(String(e)); process.on("unhandledRejection", h);
  await new AF(...names, body)(...vals);
  const tick = () => new Promise((r) => setTimeout(r, 20));
  await scenario.go({ docL, wl, g, els, net, tracks, log, tick, creates: () => creates, unhandled });
  process.off("unhandledRejection", h);
  return { log, tracks: tracks.map((t) => t.live), unhandled, intro: els["#intro"]?.hidden, err: els["#introErr"]?.textContent };
}

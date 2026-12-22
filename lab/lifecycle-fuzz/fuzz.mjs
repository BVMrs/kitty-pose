// Random user/OS event sequences against the real app.js text (fake DOM, camera, models). Every async result
// (getUserMedia, model load) is resolved by an explicit event, so interleavings are chosen by the fuzzer, no timers.
// Usage: node lab/lifecycle-fuzz/fuzz.mjs [runs=20000] [seed=1]
import fs from "node:fs";
import { MEMES, createChooser, handFeatures, faceFeatures } from "../../memes.js";
import { catSVG, PALETTES } from "../../cats.js";
import { snapCamera } from "../../crop.js";
import { stacked, integrated } from "./patches.mjs";

const master = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const strip = (s) => s.replace(/^import .*$/gm, "").replace(/^picsLoad\(\)\.then.*$/m, "").replace(/^\s*navigator\.serviceWorker.*$/gm, "");
const AF = Object.getPrototypeOf(async function () {}).constructor;
const compile = (src) => new AF("env", `const {document,navigator,location,localStorage,indexedDB,performance,requestAnimationFrame,getComputedStyle,matchMedia,URL,Image,URLSearchParams,setTimeout,console,fetch,FilesetResolver,FaceLandmarker,HandLandmarker,MEMES,createChooser,handFeatures,faceFeatures,catSVG,PALETTES,snapCamera}=env;\n${strip(src)}`);
export const VARIANTS = { master: compile(master), stacked: compile(stacked(master)), integrated: compile(integrated(master)) };

let unhandled = 0;
process.on("unhandledRejection", () => { unhandled++; });
const flush = async () => { for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r)); };

async function world(variant) {
  const els = {}, docL = [], streams = [], gum = [], loads = [], cls = {};
  let detects = 0, ignoredFlip = false, mirrored = false, throwNext = false, rq = [], wake = false, clock = 0;
  const mk = (id) => els[id] ??= { hidden: false, disabled: false, textContent: "", innerHTML: "", dataset: {}, listeners: {},
    classList: { toggle() {}, add() {}, remove() {} }, style: {}, addEventListener(t, f) { this.listeners[t] = f; },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }), play: async () => {}, clientWidth: 390, clientHeight: 500, showModal() {}, close() {} };
  const video = mk("#video"); Object.assign(video, { readyState: 4, videoWidth: 640, videoHeight: 480, requestVideoFrameCallback: (f) => rq.push(f) });
  const document = { hidden: false, querySelector: mk, addEventListener: (t, f) => docL.push(f), documentElement: {}, createElement: () => ({ getContext: () => new Proxy({}, { get: (_, k) => (k === "scale" ? (x) => { if (x < 0) mirrored = true; } : () => {}), set: () => true }), toBlob() {} }),
    fonts: { load: async () => {} }, body: { classList: { toggle: (c, on) => { cls[c] = on; } } } };
  const stream = (mode) => {
    const ls = [], t = { live: true, enabled: true, stop() { this.live = false; }, addEventListener: (_, f) => ls.push(f), end() { this.live = false; ls.forEach((f) => f()); } };
    const s = { mode, t, getTracks: () => [t], getVideoTracks: () => [t] }; streams.push(s); return s;
  };
  const det = () => ({ close() {}, detectForVideo: () => { if (throwNext) { throwNext = false; throw new Error("detect"); } detects++; return {}; } });
  const bytes = () => { let d = false; return { ok: true, body: { getReader: () => ({ read: async () => d ? { done: true } : (d = true, { done: false, value: new Uint8Array(1) }) }) } }; };
  const env = {
    document, location: { search: "" }, localStorage: { getItem: () => null, setItem() {} }, indexedDB: { open: () => ({}) },
    navigator: { userAgent: "x", mediaDevices: { getUserMedia: (c) => new Promise((ok, no) => gum.push({ ok: () => ok(stream(c.video.facingMode)), no: () => no(Object.assign(new Error("busy"), { name: "NotReadableError" })) })) },
      wakeLock: { request: async () => { if (document.hidden) throw new Error("hidden"); wake = true; } } },
    performance: { now: () => ++clock }, requestAnimationFrame() {}, getComputedStyle: () => ({ getPropertyValue: () => "" }), matchMedia: () => ({ matches: false }), URL,
    Image: class { decode() { return Promise.resolve(); } }, URLSearchParams, setTimeout: () => 0, console: { warn() {}, info() {}, log() {} }, fetch: async () => bytes(),
    // one FilesetResolver promise per load attempt: the fuzzer decides when it succeeds or fails
    FilesetResolver: { forVisionTasks: () => new Promise((ok, no) => loads.push({ ok: () => ok({}), no: () => no(new TypeError("Failed to fetch")) })) },
    FaceLandmarker: { createFromOptions: async () => det() }, HandLandmarker: { createFromOptions: async () => det() },
    MEMES, createChooser, handFeatures, faceFeatures, catSVG, PALETTES, snapCamera,
  };
  await VARIANTS[variant](env); await flush();
  const intro = () => !mk("#intro").hidden;
  const shown = () => video.srcObject;
  // one camera frame: rVFC callbacks run only for a visible page showing a live, enabled track
  const frame = () => { const s = shown(); if (document.hidden || !s?.t.live || !s.t.enabled) return 0; const q = rq; rq = []; const d = detects; q.forEach((f) => { try { f(); } catch {} }); return (detects - d) / 2; };
  const setHidden = (h) => { document.hidden = h; if (h) wake = false; docL.forEach((f) => { try { f(); } catch {} }); };
  const EVENTS = {
    tapStart: [() => !document.hidden && intro() && !mk("#start").disabled, () => mk("#start").listeners.click()],
    // a tap on a visible flip button over a live camera has to ask for the other camera
    tapFlip: [() => !document.hidden && !intro(), () => { const n = gum.length, live = shown()?.t.live; mk("#flip").listeners.click(); if (live && gum.length === n) ignoredFlip = true; }],
    hide: [() => !document.hidden, () => setHidden(true)],
    show: [() => document.hidden, () => setHidden(false)],
    cameraOk: [() => gum.length > 0, () => gum.shift().ok()],
    cameraFails: [() => gum.length > 0, () => gum.shift().no()],
    modelsOk: [() => loads.length > 0, () => loads.shift().ok()],
    modelsFail: [() => loads.length > 0, () => loads.shift().no()],
    cameraEnds: [() => shown()?.t.live === true, () => shown().t.end()],
    frame: [() => true, () => { frame(); }],
    detectThrowsOnce: [() => !throwNext, () => { throwNext = true; }],
  };
  // invariants that must hold after any event, once microtasks settle
  const stepCheck = () => {
    const bad = [], live = streams.filter((s) => s.t.live);
    if (ignoredFlip) bad.push("flip-tap-ignored");
    if (live.length > 1) bad.push("two-live-cameras");
    if (document.hidden && live.some((s) => s.t.enabled)) bad.push("camera-on-while-hidden");
    if (live.length && intro() && !mk("#start").disabled) bad.push("camera-on-behind-intro");
    if (!intro() && !gum.length && shown()?.t.live && cls.mirror !== (shown().mode === "user")) bad.push("wrong-mirroring");
    return bad;
  };
  // then let everything succeed, return to the page and look at where the app ended up
  const settle = async () => {
    throwNext = false;
    if (document.hidden) setHidden(false);
    for (let i = 0; i < 6; i++) { while (gum.length) gum.shift().ok(); while (loads.length) loads.shift().ok(); await flush(); }
    frame(); await flush();                       // transitional frame: stale callbacks may exit here
    const per = [frame(), frame(), frame()];
    const bad = [...stepCheck()], s = shown();
    const restartable = intro() && !mk("#start").disabled;
    const working = !intro() && s?.t.live && s.t.enabled && per.every((n) => n >= 1);
    if (!working && !restartable) bad.push("stuck-no-way-out");
    if (per.some((n) => n > 1)) bad.push("duplicate-loops");
    if (restartable && per.some((n) => n > 0)) bad.push("detecting-behind-intro");
    if (working && !wake) bad.push("no-wake-lock");
    // offering Start is only a way out if tapping it, with everything succeeding, works
    if (!working && restartable) {
      mk("#start").listeners.click();
      for (let i = 0; i < 6; i++) { await flush(); while (gum.length) gum.shift().ok(); while (loads.length) loads.shift().ok(); }
      await flush(); frame(); await flush();
      if (intro() || !(frame() >= 1)) bad.push("restart-fails");
    }
    if (working) {
      mirrored = false; mk("#snap").listeners.click(); await flush();
      if (mirrored !== (s.mode === "user")) bad.push("snapshot-mirrored-wrong");
      mk("#flip").listeners.click(); await flush(); while (gum.length) gum.shift().ok(); await flush();
      if (shown()?.mode === s.mode) bad.push("flip-tap-ignored");
    }
    return bad;
  };
  return { EVENTS, stepCheck, settle, state: () => ({ working: !intro() && !!shown()?.t.live }) };
}

export async function replay(variant, seq) {
  const u = unhandled, w = await world(variant), bad = new Set();
  for (const name of seq) {
    const [can, run] = w.EVENTS[name]; if (!can()) continue;
    run(); await flush(); w.stepCheck().forEach((b) => bad.add(b));
  }
  (await w.settle()).forEach((b) => bad.add(b)); await flush();
  if (unhandled > u) bad.add("unhandled-rejection");
  return bad;
}

// random walk over the events currently possible; returns the sequence taken
async function walk(variant, rand, len) {
  const w = await world(variant), seq = [];
  const weight = { frame: 4, cameraOk: 4, modelsOk: 3, tapStart: 4 };
  for (let i = 0; i < len; i++) {
    const names = Object.keys(w.EVENTS).filter((n) => w.EVENTS[n][0]());
    let x = rand() * names.reduce((a, n) => a + (weight[n] ?? 1), 0);
    const name = names.find((n) => (x -= weight[n] ?? 1) < 0) ?? names.at(-1);
    w.EVENTS[name][1](); seq.push(name); await flush();
  }
  return seq;
}

async function shrink(variant, seq, inv) {
  for (let changed = true; changed;) {
    changed = false;
    for (let n = Math.max(1, seq.length >> 1); n >= 1; n >>= 1)
      for (let i = 0; i < seq.length;) {
        const t = [...seq.slice(0, i), ...seq.slice(i + n)];
        if ((await replay(variant, t)).has(inv)) { seq = t; changed = true; } else i += n;
      }
  }
  return seq;
}

const RUNS = +process.argv[2] || 20000, SEED = +process.argv[3] || 1;
for (const variant of Object.keys(VARIANTS)) {
  let a = SEED; const rand = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const count = {}, shortest = {}; let failing = 0;
  for (let r = 0; r < RUNS; r++) {
    const seq = await walk(variant, rand, 4 + Math.floor(rand() * 22));
    const bad = await replay(variant, seq);
    if (bad.size) failing++;
    for (const b of bad) { count[b] = (count[b] || 0) + 1; if (!shortest[b] || seq.length < shortest[b].length) shortest[b] = seq; }
  }
  console.log(`\n== ${variant}: ${failing}/${RUNS} sequences violate something (${(100 * failing / RUNS).toFixed(1)} %)`);
  for (const [inv, n] of Object.entries(count).sort((x, y) => y[1] - x[1]))
    console.log(`${inv.padEnd(24)} ${String(n).padStart(6)}  min: ${(await shrink(variant, shortest[inv], inv)).join(" > ")}`);
}
process.exit(0);

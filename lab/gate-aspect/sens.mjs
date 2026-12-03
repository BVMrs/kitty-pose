// How small a handFeatures threshold change does a `--check` floor catch?
// Usage: node lab/gate-sensitivity/sens.mjs [annotations/test dir]
// Re-implements the finger/gesture logic of memes.js (aspect 1, no face) with the 4 numeric constants as parameters;
// the baseline run is asserted identical to demo/eval-hagrid.js's confusion counts before anything else is reported.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { groupOf, MAPPED, GESTURES } from "../../demo/eval-hagrid.js";
import { handFeatures } from "../../memes.js";
const ASPECT = process.env.ASPECT_MODE || "true"; // true | one

const dir = process.argv[2] || join(process.env.HAGRID_DIR || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2"), "annotations", "test");
const base = { ext: 1.12, th: 1.1, thIdx: 0.55, up: 0.35 };

const sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const known = {};
for (const cls of ["like","call","fist","one","palm","stop"]) for (const it of JSON.parse(readFileSync(`${sdir}/${cls}.json`)).items) {
  const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; known[it.id] = w / h; }
const hands = []; // {cls, p, a}
for (const fn of readdirSync(dir).filter((f) => f.endsWith(".json")).sort()) {
  const cls = fn.slice(0, -5), j = JSON.parse(readFileSync(join(dir, fn), "utf8"));
  for (const id in j) (j[id].labels || []).forEach((lab, i) => {
    const h = (j[id].hand_landmarks || [])[i];
    if (lab !== cls || !Array.isArray(h) || h.length !== 21) return;
    const a = ASPECT === "one" ? 1 : (known[id] ?? 0.75); // unmapped classes: imputed 3:4 (72% of mapped hands)
    hands.push({ cls, p: Float64Array.from(h.flat()), a, mapped: id in known && j[id].labels.length === 1 });
  });
}
let A = 1;
const D = (p, a, b) => Math.hypot((p[2 * a] - p[2 * b]) * A, p[2 * a + 1] - p[2 * b + 1]);
function predict(p, k, a) {
  A = a;
  const ext = (t, q) => D(p, t, 0) > D(p, q, 0) * k.ext;
  const thumb = D(p, 4, 9) > D(p, 3, 9) * k.th && D(p, 4, 5) > D(p, 0, 5) * k.thIdx;
  const index = ext(8, 6), middle = ext(12, 10), ring = ext(16, 14), pinky = ext(20, 18), size = D(p, 0, 9);
  const curled = 4 - index - middle - ring - pinky;
  const thumbUp = thumb && p[9] < p[5] - size * k.up;
  let t = 0, s = 0, f = 0, pt = 0, o = 0;
  if (thumbUp && curled === 4) t = 1; else if (thumb && pinky && !index && !middle && !ring) s = 1; else if (curled === 4) f = 1;
  if (index && !middle && !ring && !pinky) pt = 1;
  if (index && middle && ring && pinky && thumb) o = 1;
  if (t || s) pt = 0;
  return t ? "thumbsUp" : s ? "shaka" : f ? "fist" : pt ? "pointing" : o ? "openPalm" : "none";
}
function metrics(k) {
  const conf = {};
  for (const h of hands) { const r = (conf[h.cls] ||= {}); const g = predict(h.p, k, h.a); r[g] = (r[g] || 0) + 1; }
  const m = {};
  for (const g of GESTURES) {
    let n = 0, tp = 0;
    for (const c in conf) if (MAPPED[c] === g) { n += Object.values(conf[c]).reduce((a, b) => a + b); tp += conf[c][g] || 0; }
    m[g] = tp / n;
  }
  let n = 0, t = 0;
  for (const c in conf) if (groupOf(c) === "none") { const v = Object.values(conf[c]).reduce((a, b) => a + b); n += v; t += v - (conf[c].none || 0); }
  m.falseTrigger = t / n;
  return { m, conf };
}
const b = metrics(base);
{ // replica must equal the real handFeatures() hand by hand (single hand, no face, same aspect)
  let bad = 0, nn = 0;
  for (const h of hands) { const pts = []; for (let i = 0; i < 21; i++) pts.push({ x: h.p[2 * i], y: h.p[2 * i + 1] });
    const o = handFeatures([pts], null, h.a); const real = o.thumbsUp ? "thumbsUp" : o.shaka ? "shaka" : o.fist ? "fist" : o.pointing ? "pointing" : o.openPalm ? "openPalm" : "none";
    nn++; if (real !== predict(h.p, base, h.a)) bad++; }
  if (bad) throw new Error(`replica differs from handFeatures on ${bad}/${nn} hands`);
  console.log(`aspect mode ${ASPECT}; replica identical to real handFeatures() on ${nn} hands`);
}
const fmt = (m) => [...GESTURES, "falseTrigger"].map((g) => (100 * m[g]).toFixed(1).padStart(5)).join(" ");
console.log("\nbaseline  ", GESTURES.join(" ").padStart(0), "falseTrigger");
console.log("          ", fmt(b.m));

// worst drop (in points; a rise in falseTrigger counts as a drop) vs baseline
const drop = (m) => Math.max(...GESTURES.map((g) => 100 * (b.m[g] - m[g])), 100 * (m.falseTrigger - b.m.falseTrigger));
const scales = [0.8, 0.9, 0.95, 0.97, 0.99, 1.01, 1.03, 1.05, 1.1, 1.2];
const rows = [];
console.log("\nper-constant sweep: worst metric drop in points (gesture recall down / false-trigger up)");
console.log("const    " + scales.map((s) => `x${s}`.padStart(7)).join(""));
for (const key of Object.keys(base)) {
  const line = scales.map((s) => { const k = { ...base, [key]: base[key] * s }; const d = drop(metrics(k).m); rows.push({ key, s, d }); return d.toFixed(1).padStart(7); });
  console.log(key.padEnd(8) + " " + line.join(""));
}
console.log("\ngate = fail if any recall falls (or false trigger rises) by more than MARGIN points vs the baseline");
for (const margin of [0.5, 1, 2, 3, 5]) {
  const hit = rows.filter((r) => r.d > margin);
  console.log(`margin ${margin} pt: catches ${hit.length}/${rows.length} single-constant changes; smallest caught per constant: ` +
    Object.keys(base).map((k) => { const h = hit.filter((r) => r.key === k).map((r) => Math.abs(r.s - 1)).sort((a, c) => a - c)[0]; return `${k} ${h === undefined ? "none ≤20%" : "±" + Math.round(h * 100) + "%"}`; }).join(", "));
}
console.log("\ncharter bars on the baseline (recall >= .85, false trigger <= 10%):",
  GESTURES.map((g) => `${g} ${b.m[g] >= 0.85 ? "ok" : "FAIL"}`).join(", "), `, FT ${b.m.falseTrigger <= 0.1 ? "ok" : "FAIL"}`);

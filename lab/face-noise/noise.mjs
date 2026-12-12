// Held real face frame + i.i.d. Gaussian noise on the 52 blendshapes (additive, clipped to [0,1]) and on the 7 landmarks
// (fraction of face height), through the real faceFeatures + chooser at 30 fps. Does a held pose flicker?
// Usage: node lab/face-noise/noise.mjs
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createChooser } from "../../memes.js";
import { frameFeatures } from "../../demo/face-trace.js";
const dir = new URL("../../test/fixtures/face/", import.meta.url).pathname;
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() || 1e-12)) * Math.cos(2 * Math.PI * rnd());
const SECS = 20, FPS = 30, N = SECS * FPS;
function run(dump, fr, sb, sl) {
  const c = createChooser(); let sw = 0, last = null; const share = {};
  const ref = c.step ? null : null;
  for (let k = 0; k < N; k++) {
    const f = { ...fr, b: fr.b.map((v) => Math.min(1, Math.max(0, v + sb * gauss()))), lm: fr.lm.map(([x, y, z]) => [x + sl * gauss(), y + sl * gauss(), z]) };
    c.step(frameFeatures(dump, f), k * 1000 / FPS);
    if (k >= 30) { if (last !== null && c.current !== last) sw++; last = c.current; share[c.current] = (share[c.current] || 0) + 1; }
  }
  const top = Object.entries(share).sort((a, b) => b[1] - a[1]);
  return { sw, top: top[0][0], topShare: top[0][1] / (N - 30), shown: top.length };
}
const SB = [0, 0.02, 0.05, 0.1, 0.15, 0.2], SL = [0, 0.005, 0.01, 0.02, 0.03];
const cases = [];
for (const clip of ["happy", "anger", "fear"]) {
  const dump = JSON.parse(gunzipSync(readFileSync(dir + `hadjikhani2017-${clip}.dump.json.gz`)));
  const pick = (a, b) => dump.frames.filter((f) => f.t >= a && f.t <= b && f.b && f.lm);
  const seg = dump.segments;
  cases.push([clip + " neutral", dump, pick(-1.9, -0.1)[0]]);
  const end = seg[1]; const fs = pick(end.from + 0.8, end.to);
  cases.push([clip + " peak", dump, fs[fs.length >> 1]]);
}
// anchor: real frame-to-frame residual (x - mean of neighbours) of the dumps, i.e. an upper bound on real detector jitter
for (const clip of ["happy", "anger", "fear"]) {
  const d = JSON.parse(gunzipSync(readFileSync(dir + `hadjikhani2017-${clip}.dump.json.gz`)));
  const fs = d.frames.filter((f) => f.t > 0 && f.b && f.lm); const rb = [], rl = [];
  for (let k = 1; k < fs.length - 1; k++) { fs[k].b.forEach((v, j) => rb.push(v - (fs[k - 1].b[j] + fs[k + 1].b[j]) / 2)); fs[k].lm.forEach((p, j) => rl.push(p[0] - (fs[k - 1].lm[j][0] + fs[k + 1].lm[j][0]) / 2)); }
  const sd = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length / 1.5);
  console.log(`real residual sd ${clip}: blendshape ${sd(rb).toFixed(4)}, landmark x ${sd(rl).toFixed(4)} (${fs.length} frames)`);
}
console.log("case | sdB sdL | switches/20s | top meme (share) | memes shown");
for (const [name, dump, fr] of cases) for (const sl of SL) for (const sb of SB) {
  const r = run(dump, fr, sb, sl);
  console.log(`${name} | ${sb} ${sl} | ${r.sw} | ${r.top} (${(100 * r.topShare).toFixed(0)}%) | ${r.shown}`);
}

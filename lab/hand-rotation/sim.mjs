// Real HaGRID hands (true image aspect) rotated in the image plane about the wrist, through the real handFeatures.
// Rotation is done in pixel space (x*aspect, y) so the hand keeps its shape; then x is divided by aspect again.
// Usage: node lab/hand-rotation/sim.mjs [maxPerClass]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { handFeatures } from "../../memes.js";
const base = join(process.env.HAGRID_DIR || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2"), "annotations", "test");
const sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const MAX = +process.argv[2] || 1500;
const D = {};
for (const cls of Object.keys(MAP)) {
  const known = {};
  for (const it of JSON.parse(readFileSync(`${sdir}/${cls}.json`)).items) { const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; known[it.id] = w / h; }
  const j = JSON.parse(readFileSync(join(base, cls + ".json"), "utf8")), o = [];
  for (const id in j) { const e = j[id], h = (e.hand_landmarks || [])[0];
    if (known[id] && e.labels?.length === 1 && e.labels[0] === cls && h?.length === 21) o.push({ h: h.map(([x, y]) => ({ x, y })), a: known[id] }); }
  // deterministic thinning
  const step = Math.max(1, Math.floor(o.length / MAX)); D[cls] = o.filter((_, i) => i % step === 0);
}
const rot = (h, a, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r), w = h[0];
  return h.map((p) => { const dx = (p.x - w.x) * a, dy = p.y - w.y; return { x: w.x + (dx * c - dy * s) / a, y: w.y + dx * s + dy * c }; }); };
const angles = []; for (let d = -180; d < 180; d += 15) angles.push(d);
const res = {};
for (const cls of Object.keys(MAP)) { const g = MAP[cls]; res[cls] = angles.map((d) => {
  let hit = 0, other = 0; for (const x of D[cls]) { const f = handFeatures([rot(x.h, x.a, d)], undefined, x.a); if (f[g]) hit++; }
  return hit / D[cls].length; }); }
console.log("angle(deg, + = clockwise on screen, 0 = as recorded)   n per class:", Object.fromEntries(Object.entries(D).map(([k, v]) => [k, v.length])));
console.log("angle  " + Object.keys(MAP).map((c) => c.padStart(7)).join(""));
angles.forEach((d, i) => console.log(String(d).padStart(5) + "  " + Object.keys(MAP).map((c) => res[c][i].toFixed(2).padStart(7)).join("")));
// tolerance: contiguous angle range around 0 where recall >= 0.8 * recall at 0, plus recall of "upright-ish" +-30
for (const c of Object.keys(MAP)) { const i0 = angles.indexOf(0), r0 = res[c][i0]; let lo = 0, hi = 0;
  while (i0 - lo - 1 >= 0 && res[c][i0 - lo - 1] >= 0.8 * r0) lo++; while (i0 + hi + 1 < angles.length && res[c][i0 + hi + 1] >= 0.8 * r0) hi++;
  const all = angles.filter((_, i) => res[c][i] >= 0.8 * r0).length;
  console.log(`${c}: recall@0 ${r0.toFixed(2)}, contiguous >=80% of that: -${lo * 15}..+${hi * 15} deg, ${all}/24 angles`); }

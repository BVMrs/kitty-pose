// Can a whole-hand shape test separate tracker duplicates from touching hands better than the wrist gap alone?
// Positives (duplicates): HaGRID single-hand images copied with Gaussian jitter (sigma = j x hand size) on every landmark.
// Negatives (real touching): all two-hand "holy" (palms together) images, plus every other two-hand image.
// usage: node run.mjs [annotations/test dir]
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const dir = process.argv[2] || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2/annotations/test");
const A = 0.75;
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const P = (h) => h.map(([x, y]) => ({ x: x * A, y }));           // true-aspect coords
const dd = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const size = (h) => dd(h[0], h[9]);
const wristRatio = (a, b) => dd(a[0], b[0]) / size(a);
// shape distance: mean landmark distance / size, over the 21 points
const shape = (a, b) => a.reduce((s, p, i) => s + dd(p, b[i]), 0) / 21 / size(a);
const pcts = (v, ps) => { v = [...v].sort((x, y) => x - y); return ps.map((p) => +v[Math.min(v.length - 1, Math.floor(p * v.length))].toFixed(3)); };

const holy = [], other = [], singles = [];
for (const f of readdirSync(dir).filter((n) => n.endsWith(".json"))) {
  const cls = f.slice(0, -5), J = JSON.parse(readFileSync(join(dir, f), "utf8"));
  for (const id in J) {
    const L = (J[id].hand_landmarks || []).filter((h) => Array.isArray(h) && h.length === 21).map(P);
    if (L.length === 1 && singles.length < 20000 && rnd() < 0.05) singles.push(L[0]);
    if (L.length >= 2) {
      const [a, b] = [L[0], L[1]]; const r = wristRatio(a, b), s = shape(a, b);
      (cls === "holy" ? holy : other).push({ r, s });
    }
  }
}
const out = { holy: holy.length, other: other.length, singles: singles.length };
const dup = {};
for (const j of [0.005, 0.01, 0.02, 0.04]) dup[j] = singles.map((h) => {
  const c = h.map((p) => ({ x: p.x + gauss() * j * size(h), y: p.y + gauss() * j * size(h) }));
  return { r: wristRatio(h, c), s: shape(h, c) };
});
console.log("n", JSON.stringify(out));
console.log("percentiles [p5,p50,p95,max-ish p99] of wrist ratio r and shape distance s");
const row = (n, v) => console.log(n.padEnd(14), "r", pcts(v.map((x) => x.r), [.05, .5, .95, .99]).join("/").padEnd(26), "s", pcts(v.map((x) => x.s), [.01, .05, .5, .95]).join("/"));
row("holy", holy); row("other 2-hand", other);
for (const j in dup) row(`dup jit ${j}`, dup[j]);
const frac = (v, f) => v.filter(f).length / v.length;
console.log("\nrule                      | dup caught (jit .005/.01/.02/.04) | holy merged | other 2-hand merged");
const rules = {
  "r<0.30 (current)": (x) => x.r < 0.3, "r<0.10": (x) => x.r < 0.1, "r<0.05": (x) => x.r < 0.05,
  "s<0.01": (x) => x.s < 0.01, "s<0.02": (x) => x.s < 0.02, "s<0.03": (x) => x.s < 0.03, "s<0.05": (x) => x.s < 0.05, "s<0.08": (x) => x.s < 0.08, "s<0.12": (x) => x.s < 0.12, "s<0.20": (x) => x.s < 0.2,
  "r<.3 && s<.12": (x) => x.r < 0.3 && x.s < 0.12, "r<.3 && s<.20": (x) => x.r < 0.3 && x.s < 0.2,
};
for (const [n, f] of Object.entries(rules))
  console.log(n.padEnd(25), "|", Object.values(dup).map((v) => (100 * frac(v, f)).toFixed(1).padStart(5)).join(" "), "|",
    (100 * frac(holy, f)).toFixed(1).padStart(5), "|", (100 * frac(other, f)).toFixed(1).padStart(5));

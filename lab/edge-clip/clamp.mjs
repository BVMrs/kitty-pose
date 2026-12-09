// What if landmarks of a partly out-of-frame hand are CLAMPED to [0,1] (a pipeline that crops/clips) instead of extrapolated?
// Real HaGRID hands (all fully inside) are slid toward an edge until a given fraction of the hand's extent is outside, then clamped.
// Aspect 1 (as the committed eval); only the relative change between rows matters. Usage: node clamp.mjs <test-dir>
import fs from "node:fs";
import { handFeatures } from "../../memes.js";
const dir = process.argv[2];
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm" };
const hands = [];
for (const cls of Object.keys(MAP)) {
  const j = JSON.parse(fs.readFileSync(`${dir}/${cls}.json`));
  for (const k in j) { const e = j[k]; e.labels.forEach((l, i) => { const h = e.hand_landmarks?.[i]; if (l === cls && h?.length === 21) hands.push([MAP[cls], h]); }); }
}
const cl = (v) => Math.min(1, Math.max(0, v));
const edges = {
  "right edge": (h, f) => { const mx = Math.max(...h.map((p) => p[0])), mn = Math.min(...h.map((p) => p[0])); const s = (1 - mx) + f * (mx - mn); return h.map(([x, y]) => [x + s, y]); },
  "bottom edge": (h, f) => { const mx = Math.max(...h.map((p) => p[1])), mn = Math.min(...h.map((p) => p[1])); const s = (1 - mx) + f * (mx - mn); return h.map(([x, y]) => [x, y + s]); },
  "top edge": (h, f) => { const mn = Math.min(...h.map((p) => p[1])), mx = Math.max(...h.map((p) => p[1])); const s = mn + f * (mx - mn); return h.map(([x, y]) => [x, y - s]); },
};
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
const rec = (tx) => { const r = {}; for (const [g, h] of hands) { const p = tx(h); const f = handFeatures([p.map(([x, y]) => ({ x: cl(x), y: cl(y) }))], null); (r[g] ||= [0, 0])[1]++; if (f[g]) r[g][0]++; } return G.map((g) => (r[g][0] / r[g][1]).toFixed(2).padStart(5)).join(" "); };
console.log("hands", hands.length, "\nrecall (" + G.join(" ") + ")");
console.log("none".padEnd(26), rec((h) => h));
for (const [n, t] of Object.entries(edges)) for (const f of [0, 0.25, 0.5]) console.log(`${n}, ${f * 100}% outside`.padEnd(26), rec((h) => t(h, f)));

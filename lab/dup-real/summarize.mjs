// usage: node summarize.mjs rows.json  -> how often the real model returns a 2nd hand, and r / s of that pair
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync(process.argv[2]));
const size = (h, a) => { const xs = h.map((p) => p[0] * a), ys = h.map((p) => p[1]); return Math.hypot(xs[9] - xs[0], ys[9] - ys[0]) || 1e-9; }; // wrist->middle MCP, aspect-true
const pair = (A, B, a) => {
  const sz = (size(A, a) + size(B, a)) / 2;
  const r = Math.hypot((A[0][0] - B[0][0]) * a, A[0][1] - B[0][1]) / sz;
  let s = 0; for (let i = 0; i < 21; i++) s += Math.hypot((A[i][0] - B[i][0]) * a, A[i][1] - B[i][1]); return { r, s: s / 21 / sz };
};
const two = rows.filter((x) => x.lm.length >= 2).map((x) => ({ ...x, ...pair(x.lm[0], x.lm[1], x.aspect), same: x.hd[0][0] === x.hd[1][0] }));
console.log(`images ${rows.length}, with hand ${rows.filter((x) => x.lm.length).length}, with 2 hands ${two.length}`);
const q = (a, p) => a.slice().sort((x, y) => x - y)[Math.floor(p * (a.length - 1))].toFixed(3);
for (const k of ["r", "s"]) console.log(k, "pct 0/5/25/50/75/100:", [0, .05, .25, .5, .75, 1].map((p) => q(two.map((t) => t[k]), p)).join(" / "));
console.log("pairs with r<.3:", two.filter((t) => t.r < .3).length, " s<.03:", two.filter((t) => t.s < .03).length, " s<.05:", two.filter((t) => t.s < .05).length, " s<.1:", two.filter((t) => t.s < .1).length);
console.log("same handedness label in pair:", two.filter((t) => t.same).length, "of", two.length, "; among r<.3:", two.filter((t) => t.r < .3 && t.same).length, "/", two.filter((t) => t.r < .3).length);
console.log("\nclosest 15 pairs (cls r s sameLabel scores):");
two.sort((a, b) => a.s - b.s).slice(0, 15).forEach((t) => console.log(t.cls, t.file, t.r.toFixed(3), t.s.toFixed(3), t.same, t.hd.map((h) => h[0] + h[1].toFixed(2)).join(" ")));
console.log("\nhistogram of s (bins .02 up to .3):");
const h = {}; two.forEach((t) => { const b = Math.min(15, Math.floor(t.s / .02)); h[b] = (h[b] || 0) + 1; });
for (let b = 0; b <= 15; b++) console.log((b * .02).toFixed(2), "#".repeat(h[b] || 0), h[b] || 0);

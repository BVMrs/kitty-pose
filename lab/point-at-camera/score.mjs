// Scores the app's real hand-model output (rows.json: HaGRIDv2 point/one; rows-ctl.json: HaGRID v1 384p controls).
// Compares today's handFeatures with a 3D "rescue": also set pointing when the index is straight in world landmarks and
// clearly straighter than the other three fingers. Thresholds are picked on even-numbered files, reported on odd ones.
// usage: node score.mjs DIR   (DIR holds rows.json and rows-ctl.json written by run.mjs; not committed)
import { readFileSync } from "node:fs";
import { handFeatures } from "../../memes.js";
const load = (f, set) => JSON.parse(readFileSync(`${process.argv[2]}/${f}`)).map((r) => ({ ...r, set, half: parseInt(r.file) % 2 }));
const rows = [...load("rows.json", "v2"), ...load("rows-ctl.json", "v1")];
const d3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// chord / bone length from knuckle to tip: 1 = straight, rotation invariant
const straight = (w, m) => d3(w[m], w[m + 3]) / (d3(w[m], w[m + 1]) + d3(w[m + 1], w[m + 2]) + d3(w[m + 2], w[m + 3]));
const run = (r, rule) => {
  const hands = r.lm.map((h) => h.map(([x, y, z]) => ({ x, y, z })));
  const f = handFeatures(hands, null, r.aspect);
  let pointing = f.pointing, fist = f.fist;
  if (rule && !f.thumbsUp && !f.shaka) r.world.forEach((w) => {
    const i = straight(w, 5);
    if (i >= rule.t && i - Math.max(straight(w, 9), straight(w, 13), straight(w, 17)) >= rule.m) pointing = 1;
  });
  return pointing ? "pointing" : f.thumbsUp ? "thumbsUp" : f.shaka ? "shaka" : fist ? "fist" : f.openPalm ? "openPalm" : "none";
};
const rate = (rs, rule, g = "pointing") => rs.filter((r) => run(r, rule) === g).length / rs.length;
const of = (set, cls, half) => rows.filter((r) => r.set === set && r.cls === cls && (half === undefined || r.half === half) && r.lm.length);
const negatives = [...new Set(rows.filter((r) => r.set === "v1" && r.cls !== "one").map((r) => r.cls))];
const pc = (x) => (100 * x).toFixed(1).padStart(5);

// pick: best recall on point (even files) with <= 2 points of extra pointing fires averaged over negative classes
const extra = (rule, half) => negatives.reduce((a, c) => a + rate(of("v1", c, half), rule) - rate(of("v1", c, half), null), 0) / negatives.length;
let best;
for (let t = 0.8; t <= 0.985; t += 0.01) for (let m = 0; m <= 0.4; m += 0.025) {
  const rule = { t: +t.toFixed(3), m: +m.toFixed(3) }, rec = rate(of("v2", "point", 0), rule), e = extra(rule, 0);
  if (e <= 0.02 && (!best || rec > best.rec || (rec === best.rec && e < best.e))) best = { ...rule, rec, e };
}
console.log("picked on even files:", best);

console.log("\nmodel found a hand:");
for (const [s, c] of [["v2", "point"], ["v2", "one"]]) console.log(`  ${s} ${c}: ${rows.filter((r) => r.set === s && r.cls === c && r.lm.length).length}/100`);
console.log("\nodd files only, hand found: share of images where the app's winning flag is ...");
console.log("class      n | today: pointing  fist  none | 3D rescue: pointing  fist  none");
for (const [s, c] of [["v2", "point"], ["v2", "one"], ["v1", "one"], ...negatives.map((c) => ["v1", c])]) {
  const rs = of(s, c, 1);
  const col = (rule) => ["pointing", "fist", "none"].map((g) => pc(rate(rs, rule, g))).join(" ");
  console.log(`${(s + " " + c).padEnd(10)} ${String(rs.length).padStart(2)} | ${col(null)} | ${col(best)}`);
}
console.log("\nextra pointing fires, mean of negative classes (odd files):", pc(extra(best, 1)), "points");
const all = of("v2", "point");
console.log("\nall point images with a hand (both halves), n =", all.length, " today:", ["pointing", "fist", "none", "openPalm"].map((g) => g + " " + pc(rate(all, null, g))).join(", "));
const size = (r) => Math.max(...r.lm.map((h) => Math.hypot((h[9][0] - h[0][0]) * r.aspect, h[9][1] - h[0][1])));
const sorted = [...all].sort((a, b) => size(a) - size(b)), n3 = Math.floor(sorted.length / 3);
[["small", sorted.slice(0, n3)], ["mid", sorted.slice(n3, 2 * n3)], ["large", sorted.slice(2 * n3)]].forEach(([k, rs]) =>
  console.log(`  ${k} hands: today pointing ${pc(rate(rs, null))} | rescue ${pc(rate(rs, best))} (n=${rs.length})`));

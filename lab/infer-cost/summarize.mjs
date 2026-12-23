import { readFileSync } from "node:fs";
const { scenes, threads, rows } = JSON.parse(readFileSync(process.argv[2]));
const q = (a, p) => a.sort((x, y) => x - y)[Math.floor(p * (a.length - 1))];
const sel = (truth, m) => rows.filter((r) => r.truth === truth && r.m === m);
console.log(`scenes ${scenes.length}, threaded ${threads}, timed frames ${rows.length}`);
console.log("hands in frame | model | n | p25 ms | median ms | p90 ms | mean count found");
for (const truth of [0, 1, 2]) for (const m of ["face", 1, 2]) {
  const s = sel(truth, m), ms = s.map((r) => r.ms);
  console.log([truth, m === "face" ? "face" : `hand numHands=${m}`, s.length, q(ms, .25).toFixed(1), q(ms, .5).toFixed(1), q(ms, .9).toFixed(1), (s.reduce((a, r) => a + r.found, 0) / s.length).toFixed(2)].join(" | "));
}
// Paired ratio per (round, scene): robust to load drifting between rounds.
const med = (truth, m, round, si) => q(sel(truth, m).filter((r) => r.round === round && r.si === si).map((r) => r.ms), .5);
const keys = [...new Set(rows.map((r) => `${r.round},${r.si}`))].map((k) => k.split(",").map(Number));
console.log("\npaired ratios (median over round x scene, 95% range of scene medians)");
for (const [label, a, b] of [["1 hand: numHands 2 / 1", [1, 2], [1, 1]], ["0 hands: numHands 2 / 1", [0, 2], [0, 1]], ["2 hands: numHands 2 / 1", [2, 2], [2, 1]],
  ["1 hand: hand(2) / face", [1, 2], [1, "face"]], ["0 hands: hand(2) / face", [0, 2], [0, "face"]]]) {
  const rs = keys.map(([r, s]) => ({ s, x: med(...a, r, s) / med(...b, r, s) }));
  const per = scenes.map((_, i) => q(rs.filter((r) => r.s === i).map((r) => r.x), .5));
  console.log(`${label}: ${q(rs.map((r) => r.x), .5).toFixed(2)}  (scenes ${Math.min(...per).toFixed(2)}..${Math.max(...per).toFixed(2)})`);
}

// Where do each gesture's fires come from? Decomposes precision by HaGRID class group, at aspect 1 (today's eval)
// and 0.75 (3:4 portrait, 72% of HaGRID). usage: node run.mjs <annotations/test dir>
import fs from "node:fs";
import { handFeatures } from "../../memes.js";
import { MAPPED, groupOf, GESTURES } from "../../demo/eval-hagrid.js";
const dir = process.argv[2];
for (const asp of [1, 0.75]) {
  const fires = {}; const n = {};   // fires[g][cls], n[cls]
  for (const g of GESTURES) fires[g] = {};
  for (const fn of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const cls = fn.slice(0, -5), j = JSON.parse(fs.readFileSync(`${dir}/${fn}`, "utf8"));
    for (const id in j) { const e = j[id]; (e.labels || []).forEach((l, i) => {
      const h = e.hand_landmarks?.[i]; if (l !== cls || !Array.isArray(h) || h.length !== 21) return;
      n[cls] = (n[cls] || 0) + 1;
      const f = handFeatures([h.map(([x, y]) => ({ x, y }))], null, asp);
      const p = GESTURES.find((g) => f[g]); if (p) fires[p][cls] = (fires[p][cls] || 0) + 1;
    }); }
  }
  console.log(`\n=== aspect ${asp} ===`);
  for (const g of GESTURES) {
    const tp = Object.entries(fires[g]).filter(([c]) => MAPPED[c] === g).reduce((a, [, v]) => a + v, 0);
    const by = { distinct: 0, no_gesture: 0, lookalike: 0, other_mapped: 0 };
    for (const [c, v] of Object.entries(fires[g])) { if (MAPPED[c] === g) continue;
      const k = MAPPED[c] ? "other_mapped" : groupOf(c) === "ambiguous" ? "lookalike" : groupOf(c) === "none" ? "distinct" : "no_gesture"; by[k] += v; }
    const all = tp + Object.values(by).reduce((a, b) => a + b, 0), strict = tp + by.distinct + by.no_gesture + by.other_mapped;
    const top = Object.entries(fires[g]).filter(([c]) => MAPPED[c] !== g).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c, v]) => `${c} ${v}`).join(", ");
    console.log(`${g.padEnd(9)} tp ${tp}  fires ${all}  precision(all) ${(tp / all).toFixed(3)}  precision(excl look-alikes) ${(tp / strict).toFixed(3)}  by: ${JSON.stringify(by)}\n          top false sources: ${top}`);
  }
}

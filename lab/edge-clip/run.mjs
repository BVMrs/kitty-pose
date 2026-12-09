// Recall of handFeatures on HaGRID hands split by how much of the hand lies outside the frame (landmarks outside [0,1]).
// Usage: node run.mjs <test-dir>
import fs from "node:fs";
import { handFeatures } from "../../memes.js";
const dir = process.argv[2];
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
const bins = ["inside", "1-4 pts out", "5+ pts out"];
const R = {}; let total = 0;
for (const fn of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
  const cls = fn.replace(".json", ""); if (!MAP[cls]) continue;
  const j = JSON.parse(fs.readFileSync(`${dir}/${fn}`));
  for (const k in j) {
    const e = j[k], L = e.hand_landmarks || [];
    e.labels.forEach((lab, i) => {
      if (lab !== cls) return;
      const h = L[i]; if (!h || h.length !== 21) return;
      const out = h.filter(([x, y]) => x < 0 || x > 1 || y < 0 || y > 1).length;
      const b = out === 0 ? 0 : out < 5 ? 1 : 2;
      const f = handFeatures([h.map(([x, y]) => ({ x, y }))], null);
      const ok = f[MAP[cls]] ? 1 : 0;
      const r = ((R[MAP[cls]] ||= {})[b] ||= { n: 0, ok: 0 }); r.n++; r.ok += ok; total++;
    });
  }
}
console.log("hands", total);
for (const g of G) console.log(g.padEnd(10), bins.map((n, b) => { const r = R[g]?.[b] || { n: 0, ok: 0 }; return `${n}: n=${r.n} recall ${(r.ok / (r.n || 1)).toFixed(3)}`; }).join(" | "));

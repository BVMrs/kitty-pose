// Real two-hand HaGRID annotations vs the PR #88 wrist-distance de-dup rule (drop a hand whose wrist is < 0.3 x the earlier hand's size from its wrist).
// usage: node run.mjs [annotations/test dir]   (memes.js = master; the PR rule is re-implemented verbatim below)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const { handFeatures, validHand } = await import("../../memes.js");
const dir = process.argv[2] || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2/annotations/test");
const dedupe = (hands, a) => { const d = (p, q) => Math.hypot((p.x - q.x) * a, p.y - q.y); return hands.filter((h, i) => !hands.slice(0, i).some((e) => d(h[0], e[0]) < 0.3 * d(e[0], e[9]))); };
const ASP = [1, 4 / 3, 16 / 9];
const rows = {};
for (const f of readdirSync(dir)) {
  const cls = f.replace(".json", ""), j = JSON.parse(readFileSync(join(dir, f), "utf8"));
  for (const id in j) {
    const hs = (j[id].hand_landmarks || []).map((h) => h.map(([x, y]) => ({ x, y }))).filter(validHand);
    if (hs.length !== 2) continue;
    const r = (rows[cls] ??= { n: 0, ratios: [], drop: ASP.map(() => 0), palmsLost: ASP.map(() => 0), palms: 0 });
    r.n++;
    const d1 = (a) => Math.hypot((hs[1][0].x - hs[0][0].x) * a, hs[1][0].y - hs[0][0].y) / Math.hypot((hs[0][0].x - hs[0][9].x) * a, hs[0][0].y - hs[0][9].y);
    r.ratios.push(d1(4 / 3));
    const base = handFeatures(hs, undefined, 4 / 3); if (base.twoPalms) r.palms++;
    ASP.forEach((a, k) => { const dd = dedupe(hs, a); if (dd.length < 2) { r.drop[k]++; if (handFeatures(hs, undefined, a).twoPalms) r.palmsLost[k]++; } });
  }
}
const q = (a, p) => { a = [...a].sort((x, y) => x - y); return a[Math.floor(p * (a.length - 1))].toFixed(2); };
console.log("class | 2-hand imgs | wrist-gap/size p1 p5 p50 | merged by rule @aspect 1, 4:3, 16:9 | merged AND twoPalms lost @same");
let T = 0, D = [0, 0, 0];
for (const c of Object.keys(rows).sort()) { const r = rows[c]; T += r.n; r.drop.forEach((x, k) => (D[k] += x));
  console.log(c.padEnd(18), String(r.n).padStart(5), `${q(r.ratios, .01)} ${q(r.ratios, .05)} ${q(r.ratios, .5)}`, r.drop.join("/"), r.palmsLost.join("/")); }
console.log("TOTAL", T, "merged", D.join("/"), D.map((x) => (100 * x / T).toFixed(2) + "%").join(" "));

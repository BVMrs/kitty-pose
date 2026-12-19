// twoPalms (the wizard trigger) per HaGRID test class, master vs PR #88 dedupe, true aspect unknown -> 4:3. Also how many dropped hands are near-exact copies.
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const { handFeatures, validHand } = await import("../../memes.js");
const dir = process.argv[2] || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2/annotations/test");
const A = 4 / 3, d = (p, q) => Math.hypot((p.x - q.x) * A, p.y - q.y);
const dedupe = (hs) => hs.filter((h, i) => !hs.slice(0, i).some((e) => d(h[0], e[0]) < 0.3 * d(e[0], e[9])));
let tot = { n: 0, base: 0, pr: 0 };
for (const f of readdirSync(dir).sort()) {
  const j = JSON.parse(readFileSync(join(dir, f), "utf8")); let n = 0, b = 0, p = 0, exact = 0, dropped = 0;
  for (const id in j) {
    const hs = (j[id].hand_landmarks || []).map((h) => h.map(([x, y]) => ({ x, y }))).filter(validHand);
    if (!hs.length) continue; n++;
    b += handFeatures(hs, undefined, A).twoPalms; p += handFeatures(dedupe(hs), undefined, A).twoPalms;
    if (hs.length === 2 && dedupe(hs).length === 1) { dropped++; const m = Math.max(...hs[0].map((q, i) => d(q, hs[1][i]))) / d(hs[0][0], hs[0][9]); if (m < 0.1) exact++; }
  }
  tot.n += n; tot.base += b; tot.pr += p;
  if (b || p) console.log(f.replace(".json", "").padEnd(16), `imgs ${n}`.padEnd(11), `twoPalms master ${(100 * b / n).toFixed(1)}%  PR ${(100 * p / n).toFixed(1)}%`, `dropped ${dropped} (near-copies, all landmarks within 0.1 size: ${exact})`);
}
console.log("ALL", tot.n, `master ${(100 * tot.base / tot.n).toFixed(2)}% PR ${(100 * tot.pr / tot.n).toFixed(2)}%`);

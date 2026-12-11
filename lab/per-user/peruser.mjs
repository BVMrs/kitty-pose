// Per-user recall of the real handFeatures on HaGRID test (true image aspect). Is a miss a property of the person (stuck) or of the frame?
// Usage: node lab/per-user/peruser.mjs [annotations/test dir]
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const { handFeatures } = await import(process.env.PATCH ? "./memes-shaka2.js" : "../../memes.js");
const dir = process.argv[2] || join(process.env.HAGRID_DIR || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2"), "annotations", "test");
const sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const known = {};
for (const cls of Object.keys(MAP)) for (const it of JSON.parse(readFileSync(`${sdir}/${cls}.json`)).items) {
  const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; known[it.id] = w / h; }
const per = {}; // g -> user -> [hit,n]
for (const cls of Object.keys(MAP)) {
  const g = cls === "palm" || cls === "stop" ? "openPalm:" + cls : MAP[cls], j = JSON.parse(readFileSync(join(dir, cls + ".json"), "utf8"));
  for (const id in j) {
    const e = j[id], a = known[id];
    if (!a || (e.labels || []).length !== 1 || e.labels[0] !== cls) continue;
    const h = (e.hand_landmarks || [])[0];
    if (!Array.isArray(h) || h.length !== 21) continue;
    const f = handFeatures([h.map(([x, y]) => ({ x, y }))], undefined, a);
    const u = e.user_id; ((per[g] ??= {})[u] ??= [0, 0]); per[g][u][0] += f[MAP[cls]] === 1; per[g][u][1]++;
  }
}
const MIN = 5;
for (const g of Object.keys(per)) {
  const us = Object.values(per[g]).filter(([, n]) => n >= MIN);
  const hits = Object.values(per[g]).reduce((s, [h]) => s + h, 0), n = Object.values(per[g]).reduce((s, [, n]) => s + n, 0);
  const r = us.map(([h, n]) => h / n), p = hits / n;
  const lo = r.filter((x) => x < 0.5).length, never = r.filter((x) => x === 0).length, always = r.filter((x) => x === 1).length;
  // binomial expectation if every user had the pooled recall p: fraction of users with recall<0.5
  let exp = 0; for (const [, m] of us) { let c = 0, b = 1; for (let k = 0; k <= m; k++) { if (k / m < 0.5) c += b * p ** k * (1 - p) ** (m - k); b = b * (m - k) / (k + 1); } exp += c; }
  console.log(`${g.padEnd(9)} pooled ${p.toFixed(3)} users(n>=${MIN}) ${us.length}  recall<0.5: ${lo} (${(100*lo/us.length).toFixed(1)}%, iid-expect ${(100*exp/us.length).toFixed(1)}%)  never: ${never} (${(100*never/us.length).toFixed(1)}%)  always: ${(100*always/us.length).toFixed(1)}%`);
}

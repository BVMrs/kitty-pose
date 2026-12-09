// Does the patch tuned on HaGRID test hold on the untouched val split?
// usage: node holdout.mjs <annotations dir containing test/ and val/> <sizes dir (exact-aspect-slices/sizes)>
// Aspect: val image sizes are not fetched, so every hand (test and val alike) gets an aspect drawn
// with a seeded RNG from the pool of true test aspects (same treatment both splits, so the comparison is fair).
import fs from "node:fs";
const [root, sdir] = process.argv.slice(2);
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
let seed = 4242; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pool = [];
for (const cls of Object.keys(MAP)) for (const it of JSON.parse(fs.readFileSync(`${sdir}/${cls}.json`)).items) {
  const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; pool.push(w / h); }
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function load(split) {
  const hands = [], users = new Set();
  for (const fn of fs.readdirSync(`${root}/${split}`).filter((f) => f.endsWith(".json"))) {
    const cls = fn.replace(".json", ""), j = JSON.parse(fs.readFileSync(`${root}/${split}/${fn}`));
    for (const k in j) { const e = j[k]; users.add(e.user_id);
      const idx = e.labels.map((l, i) => (l === cls ? i : -1)).filter((i) => i >= 0);
      if (idx.length !== 1) continue; const lm = e.hand_landmarks?.[idx[0]]; if (!lm || lm.length !== 21) continue;
      const A0 = pool[Math.floor(rnd() * pool.length)];
      const h = lm.map(([x, y]) => ({ x: x * A0, y })), r = (t, p) => d(h[t], h[0]) / d(h[p], h[0]);
      hands.push({ cls, user: e.user_id, ext: [r(8, 6), r(12, 10), r(16, 14), r(20, 18)], t1: d(h[4], h[9]) / d(h[3], h[9]), t2: d(h[4], h[5]) / d(h[0], h[5]), up: (h[2].y - h[4].y) / d(h[0], h[9]) }); } }
  return { hands, users };
}
const BASE = { ext: 1.12, t1: 1.1, t2: 0.55, up: 0.35, shakaThumb: null };
const SETS = { master: BASE, "shaka.2 up.25": { ...BASE, shakaThumb: 0.2, up: 0.25 }, "shaka.3 up.25": { ...BASE, shakaThumb: 0.3, up: 0.25 } };
function pred(x, p) {
  const [i, m, r, pk] = x.ext.map((v) => v > p.ext), thumb = x.t1 > p.t1 && x.t2 > p.t2;
  const curled = [i, m, r, pk].filter((v) => !v).length, out = {};
  if (thumb && x.up > p.up && curled === 4) out.thumbsUp = 1;
  else if ((p.shakaThumb != null ? x.t1 > p.t1 && x.t2 > p.shakaThumb : thumb) && pk && !i && !m && !r) out.shaka = 1;
  else if (curled === 4) out.fist = 1;
  if (i && !m && !r && !pk && !out.thumbsUp && !out.shaka) out.pointing = 1;
  if (i && m && r && pk && thumb) out.openPalm = 1;
  return G.find((g) => out[g]) || "none";
}
const T = load("test"), V = load("val");
const shared = [...V.users].filter((u) => T.users.has(u)).length;
console.log(`test hands ${T.hands.length} users ${T.users.size}; val hands ${V.hands.length} users ${V.users.size}; users in both ${shared}`);
const stats = (H, p) => { const o = {};
  for (const g of G) { const s = H.filter((x) => MAP[x.cls] === g); o[g] = s.filter((x) => pred(x, p) === g).length / s.length; o["n" + g] = s.length; }
  const un = H.filter((x) => !MAP[x.cls]); o.falseTrig = un.filter((x) => pred(x, p) !== "none").length / un.length;
  const ng = un.filter((x) => x.cls === "no_gesture"); o.noGestureTrig = ng.length ? ng.filter((x) => pred(x, p) !== "none").length / ng.length : NaN; return o; };
const f = (v) => (100 * v).toFixed(1);
for (const [name, p] of Object.entries(SETS)) {
  const t = stats(T.hands, p), v = stats(V.hands, p);
  console.log(`\n## ${name}\n${"".padEnd(14)}test    val     diff(pts)`);
  for (const g of [...G, "falseTrig", "noGestureTrig"]) console.log(g.padEnd(14), f(t[g]).padStart(5), f(v[g]).padStart(7), (100 * (v[g] - t[g])).toFixed(1).padStart(8), g in t && "n" + g in t ? ` (n ${t["n" + g]}/${v["n" + g]})` : "");
}

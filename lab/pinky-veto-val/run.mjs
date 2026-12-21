// pinky-veto on the HaGRID val split (user-disjoint holdout). usage: node run.mjs <annotations root with test/ and val/> <exact-aspect-slices/sizes>
// val image sizes are not fetched: each hand gets an aspect drawn (seeded) from the pool of true test aspects of the mapped classes; test is scored the same way for a like-for-like comparison.
import fs from "node:fs";
const [root, sdir] = process.argv.slice(2);
let seed = 4242; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pool = [];
for (const c of ["call", "like", "fist", "one", "palm", "stop"]) for (const it of JSON.parse(fs.readFileSync(`${sdir}/${c}.json`)).items) { const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; pool.push(w / h); }
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function load(split) {
  const out = [];
  for (const fn of fs.readdirSync(`${root}/${split}`).filter((f) => f.endsWith(".json"))) {
    const cls = fn.replace(".json", ""), j = JSON.parse(fs.readFileSync(`${root}/${split}/${fn}`));
    for (const k in j) { const e = j[k]; const idx = e.labels.map((l, i) => (l === cls ? i : -1)).filter((i) => i >= 0);
      if (cls === "call" && idx.length !== 1) continue;
      for (const i of idx) { const lm = e.hand_landmarks?.[i]; if (!lm || lm.length !== 21) continue;
        const A0 = pool[Math.floor(rnd() * pool.length)], h = lm.map(([x, y]) => ({ x: x * A0, y })), r = (t, p) => d(h[t], h[0]) / d(h[p], h[0]);
        out.push({ cls, user: e.user_id, ext: [r(8, 6), r(12, 10), r(16, 14), r(20, 18)], t1: d(h[4], h[9]) / d(h[3], h[9]), t2: d(h[4], h[5]) / d(h[0], h[5]), tp: d(h[4], h[17]) / d(h[0], h[9]) }); } } }
  return out;
}
const shaka = (x, p) => { const [i, m, r, pk] = x.ext.map((v) => v > 1.12); return pk && !i && !m && !r && x.t1 > p.t1 && x.t2 > p.t2 && (p.tp == null || x.tp > p.tp); };
const sets = [{ name: "master t2>.55", t1: 1.1, t2: .55 }, { name: "patch t2>.2", t1: 1.1, t2: .2 },
  ...[.5, .6, .7, .8, .9, 1.0].map((tp) => ({ name: `t2>.2 tp>${tp}`, t1: 1.1, t2: .2, tp }))];
const pct = (k, n) => (100 * k / n).toFixed(1);
for (const split of ["test", "val"]) {
  const H = load(split), call = H.filter((x) => x.cls === "call"), lf = H.filter((x) => x.cls === "little_finger"), rk = H.filter((x) => x.cls === "rock");
  const oth = H.filter((x) => !["call", "like", "fist", "one", "palm", "stop"].includes(x.cls)), ex = oth.filter((x) => x.cls !== "little_finger" && x.cls !== "hand_heart2");
  console.log(`\n## ${split}: call ${call.length}, little_finger ${lf.length} (${new Set(lf.map((x) => x.user)).size} users), rock ${rk.length}, unmapped ${oth.length}, users ${new Set(H.map((x) => x.user)).size}`);
  console.log("set | call recall | little_finger | rock | all unmapped | unmapped excl lf+heart2");
  for (const p of sets) { const f = (a) => a.filter((x) => shaka(x, p)).length;
    console.log(p.name.padEnd(16), [call, lf, rk, oth, ex].map((a) => `${pct(f(a), a.length)}%`.padStart(7)).join(" ")); }
}

// Pinky-only veto for the shaka patch. Which thumb test keeps `call` recall but stops little_finger (pinky up, thumb tucked) firing shaka?
// usage: node run.mjs <annotations test dir> <mapped sizes dir> <unmapped sizes dir>
// Every hand uses its true image aspect (JPEG-header sizes; sampled for unmapped classes, all for call).
import fs from "node:fs";
const [dir, msz, usz] = process.argv.slice(2);
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function load(cls, sdir, onlyOne) {
  const S = JSON.parse(fs.readFileSync(`${sdir}/${cls}.json`)), j = JSON.parse(fs.readFileSync(`${dir}/${cls}.json`)), out = [];
  for (const it of S.items) { const e = j[it.id]; if (!e) continue;
    const [w, hh] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h], A0 = w / hh;
    if (onlyOne && e.labels.filter((l) => l === cls).length !== 1) continue;
    e.labels.forEach((lab, i) => { if (lab !== cls) return; const lm = e.hand_landmarks?.[i]; if (!lm || lm.length !== 21) return;
      const h = lm.map(([x, y]) => ({ x: x * A0, y })), r = (t, p) => d(h[t], h[0]) / d(h[p], h[0]);
      out.push({ cls, ext: [r(8, 6), r(12, 10), r(16, 14), r(20, 18)], t1: d(h[4], h[9]) / d(h[3], h[9]), t2: d(h[4], h[5]) / d(h[0], h[5]),
        // extra thumb cues: tip distance from pinky MCP (thumb out sideways), in hand sizes
        tp: d(h[4], h[17]) / d(h[0], h[9]), up: (h[2].y - h[4].y) / d(h[0], h[9]) }); }); }
  return out;
}
const mapped = ["call", "like", "fist", "one", "palm", "stop"];
const M = Object.fromEntries(mapped.map((c) => [c, load(c, msz, true)]));
const U = Object.fromEntries(fs.readdirSync(usz).filter((f) => f.endsWith(".json") && fs.statSync(`${usz}/${f}`).size > 0).map((f) => f.replace(".json", ""))
  .map((c) => [c, load(c, usz, false)]));
// shaka fires iff not thumbsUp, thumb test passes, pinky out, idx/mid/ring curled. shaka (t1 > T1 && t2 > T2) [&& tp > TP]
const shaka = (x, p) => { const [i, m, r, pk] = x.ext.map((v) => v > 1.12);
  if (!(pk && !i && !m && !r)) return false;
  return x.t1 > p.t1 && x.t2 > p.t2 && (p.tp == null || x.tp > p.tp); };
const pct = (k, n) => (100 * k / n).toFixed(1);
const rows = [];
const grid = [];
for (const t2 of [0.2, 0.3, 0.4, 0.55]) for (const t1 of [1.1, 1.2, 1.3]) grid.push({ name: `t2>${t2} t1>${t1}`, t1, t2, up: 0.25 });
for (const tp of [0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.1]) grid.push({ name: `t2>.2 t1>1.1 tp>${tp}`, t1: 1.1, t2: 0.2, tp, up: 0.25 });
const master = { name: "master (t2>.55 t1>1.1)", t1: 1.1, t2: 0.55, up: 0.35 };
console.log("n call", M.call.length, "n little_finger", U.little_finger?.length, "unmapped classes", Object.keys(U).length, "hands", Object.values(U).flat().length);
console.log("\nset | call recall | little_finger shaka | rock shaka | all-unmapped shaka | other-unmapped shaka (excl. little_finger,hand_heart2)");
for (const p of [master, ...grid]) {
  const rc = M.call.filter((x) => shaka(x, p)).length;
  const lf = U.little_finger.filter((x) => shaka(x, p)).length;
  const all = Object.values(U).flat(), ak = all.filter((x) => shaka(x, p)).length;
  const oth = all.filter((x) => x.cls !== "little_finger" && x.cls !== "hand_heart2"), ok = oth.filter((x) => shaka(x, p)).length;
  console.log(p.name.padEnd(26), `${pct(rc, M.call.length)}%`.padStart(7), `${pct(lf, U.little_finger.length)}%`.padStart(7), `${pct(U.rock.filter((x) => shaka(x, p)).length, U.rock.length)}%`.padStart(6), `${pct(ak, all.length)}%`.padStart(6), `${pct(ok, oth.length)}%`.padStart(6));
}
// distribution of thumb cues: call vs little_finger
const q = (a, f, ps) => { const v = a.map(f).sort((x, y) => x - y); return ps.map((p) => v[Math.floor(p * (v.length - 1))].toFixed(2)).join(" / "); };
for (const [nm, a] of [["call", M.call], ["little_finger", U.little_finger]]) for (const k of ["t1", "t2", "tp"])
  console.log(nm.padEnd(14), k, "p10/p25/p50/p75/p90:", q(a.filter((x) => { const [i, m, r, pk] = x.ext.map((v) => v > 1.12); return pk && !i && !m && !r; }), (x) => x[k], [.1, .25, .5, .75, .9]));

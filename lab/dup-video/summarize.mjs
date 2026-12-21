// usage: node summarize.mjs rows.json -> per motion: frames with a 2nd hand, min shape distance s, duplicates (s<.1 / r<.3)
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync(process.argv[2]));
const size = (h, a) => Math.hypot((h[9][0] - h[0][0]) * a, h[9][1] - h[0][1]) || 1e-9;
const pair = (A, B, a) => { const sz = (size(A, a) + size(B, a)) / 2; let s = 0; for (let i = 0; i < 21; i++) s += Math.hypot((A[i][0] - B[i][0]) * a, A[i][1] - B[i][1]);
  return { r: Math.hypot((A[0][0] - B[0][0]) * a, A[0][1] - B[0][1]) / sz, s: s / 21 / sz }; };
for (const m of ["still", "shake", "drift", "fast"]) {
  const R = rows.filter((x) => x.m === m); let fr = 0, h1 = 0, h2 = 0, clips = 0, clips2 = 0, flick = 0; const ps = [];
  for (const c of R) { let any = false, two = 0, prev = null;
    for (const f of c.frames) { fr++; if (f.lm.length) h1++; if (f.lm.length >= 2) { h2++; two++; ps.push({ ...pair(f.lm[0], f.lm[1], c.aspect), cls: c.cls, file: c.file, same: f.hd[0][0] === f.hd[1][0] }); }
      const n = f.lm.length; if (prev !== null && n !== prev) flick++; prev = n; }
    if (c.frames.some((f) => f.lm.length)) clips++; if (two) clips2++; }
  const mn = (k) => ps.length ? Math.min(...ps.map((p) => p[k])).toFixed(3) : "-";
  console.log(`${m.padEnd(5)} clips ${R.length} (hand in ${clips}, 2nd hand in ${clips2}), frames ${fr}: >=1 hand ${h1}, 2 hands ${h2}, count changes ${flick}; min r ${mn("r")} min s ${mn("s")}; r<.3: ${ps.filter((p) => p.r < .3).length}, s<.1: ${ps.filter((p) => p.s < .1).length}, same-label pairs ${ps.filter((p) => p.same).length}`);
  ps.sort((a, b) => a.s - b.s).slice(0, 3).forEach((p) => console.log("   closest", p.cls, p.file, "r", p.r.toFixed(2), "s", p.s.toFixed(2), p.same));
}

// usage: node summarize.mjs out.json
import { readFileSync } from "node:fs";
const o = JSON.parse(readFileSync(process.argv[2]));
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const classes = [...new Set(o.v0.rows.map((r) => r.cls))];
for (const v of ["v0", "v1"]) console.log(v, "init ms", Math.round(o[v].initMs), "per-image ms", o[v].perImgMs.toFixed(1));
console.log("class | found v0 | found v1 | recall(all) v0 | v1 | same gesture | mean landmark shift (x,y; frame units) when both found");
let tot = 0, same = 0;
for (const c of classes) {
  const a = o.v0.rows.filter((r) => r.cls === c), b = o.v1.rows.filter((r) => r.cls === c);
  const f = (rs) => rs.filter((r) => r.n > 0).length;
  const rec = (rs) => MAP[c] ? (rs.filter((r) => r.g === MAP[c]).length / rs.length).toFixed(2) : "-";
  let sg = 0, d = 0, nd = 0;
  a.forEach((r, i) => { if (r.g === b[i].g) sg++; if (r.n && b[i].n && r.lm[0]) { r.lm[0].forEach((p, k) => { d += Math.hypot(p[0] - b[i].lm[0][k][0], p[1] - b[i].lm[0][k][1]); nd++; }); } });
  tot += a.length; same += sg;
  console.log(c, "|", f(a), "|", f(b), "|", rec(a), "|", rec(b), "|", sg + "/" + a.length, "|", nd ? (d / nd).toFixed(4) : "-");
}
console.log("same gesture overall", same + "/" + tot);

// usage: node lab/lookdown/analyse.mjs ROWS.json     (prints aggregates only; no per-person values)
import { readFileSync } from "node:fs";
import { createChooser, faceFeatures, handFeatures, MEMES } from "../../memes.js";

const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const features = (d) => { const lm = []; for (const [i, [x, y]] of Object.entries(d.lm)) lm[i] = { x, y }; lm.length = 478; return { ...faceFeatures(d.b, lm), ...handFeatures([], null) }; };
const shown = (f) => { const c = createChooser(); for (let k = 0; k < 90; k++) c.step(f, k * 33); return c.current; };   // held 3 s
const q = (v, ps = [0.5, 0.75, 0.9, 0.98]) => { const s = [...v].sort((a, b) => a - b); return ps.map((p) => s[Math.round(p * (s.length - 1))].toFixed(2)).join(" "); };
const tally = (a) => Object.entries(a.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ");
const get = (mode, v, h) => new Map(rows.filter((r) => r.cond === `V${v}_H${h}` && r[mode]).map((r) => [r.id, { f: features(r[mode]), b: r[mode].b }]));
const down = (b) => (b.eyeLookDownLeft + b.eyeLookDownRight) / 2;
const sleepy = MEMES.find((m) => m.id === "sleepy");

for (const mode of ["video", "still"]) {
  console.log(`\n## ${mode.toUpperCase()} mode, straight ahead (H0). percentiles 50 75 90 98`);
  for (const v of [10, 0, -10]) {
    const a = [...get(mode, v, 0).values()];
    console.log(`V${v}: faces ${a.length} | eyeLookDown ${q(a.map((x) => down(x.b)))} | blink(min L,R) ${q(a.map((x) => x.f.blink))} | squint ${q(a.map((x) => x.f.squint))} | blink>.55 ${a.filter((x) => x.f.blink > 0.55).length} | sleepy>=.35 ${a.filter((x) => sleepy.score(x.f) >= 0.35).length}`);
    console.log(`   shown: ${tally(a.map((x) => shown(x.f)))}`);
  }
  for (const [from, to] of [[0, -10], [0, 10]]) {
    const A = get(mode, from, 0), B = get(mode, to, 0), ids = [...A.keys()].filter((i) => B.has(i));
    for (const k of ["blink", "squint"]) {
      const d = ids.map((i) => B.get(i).f[k] - A.get(i).f[k]);
      console.log(`paired V${to} - V${from} ${k} (n=${ids.length}): median ${q(d, [0.5])}, p10/p90 ${q(d, [0.1, 0.9])}, rose for ${d.filter((x) => x > 0).length}`);
    }
  }
}
console.log("\n## sideways glance (VIDEO): gazeSide percentiles 50 75 90 98, side-eye shown");
for (const v of [10, 0, -10]) for (const h of [-15, 0, 15]) {
  const a = [...get("video", v, h).values()];
  console.log(`V${v} H${h}: ${q(a.map((x) => x.f.gazeSide))} | side-eye ${a.filter((x) => shown(x.f) === "side-eye").length}/${a.length} | blink>.55 ${a.filter((x) => x.f.blink > 0.55).length}`);
}

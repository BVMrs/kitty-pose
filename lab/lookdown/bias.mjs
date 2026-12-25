// usage: node lab/lookdown/bias.mjs ROWS.json MIRROR_ROWS.json
// Original + mirrored images form an exactly left/right symmetric set, so any A/B difference left is the model's.
import { readFileSync } from "node:fs";
const [rows, mir] = process.argv.slice(2).map((p) => JSON.parse(readFileSync(p, "utf8")));
const pick = (set, cond) => set.filter((r) => r.cond === cond && r.video).map((r) => r.video.b);
const A = (b) => (b.eyeLookOutLeft + b.eyeLookInRight) / 2, B = (b) => (b.eyeLookInLeft + b.eyeLookOutRight) / 2;
// H+15 originals and mirrored H-15 glance toward A; H-15 originals and mirrored H+15 toward B
const toA = [...pick(mir, "V0_H15"), ...pick(mir, "MV0_H-15")], toB = [...pick(mir, "V0_H-15"), ...pick(mir, "MV0_H15")];
const level = [...pick(mir, "V0_H0"), ...pick(mir, "MV0_H0")];
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1];
console.log(`glance median: A ${med(toA.map(A)).toFixed(2)}  B ${med(toB.map(B)).toFixed(2)}   n=${toA.length}/${toB.length}`);
console.log(`looking at camera, median: A ${med(level.map(A)).toFixed(2)}  B ${med(level.map(B)).toFixed(2)}`);
// side-eye wins the chooser when its ramp(.35,.65) reaches .35, i.e. gazeSide > .455
const fires = (set, k) => set.filter((b) => Math.max(A(b), k * B(b)) > 0.455).length;
console.log("gain on B | glance A | glance B | looking at camera (false)");
for (const k of [1, 1.2, 1.35, 1.5, 1.7]) console.log(`${k} | ${fires(toA, k)}/${toA.length} | ${fires(toB, k)}/${toB.length} | ${fires(level, k)}/${level.length}`);

const f = (b) => ({ wide: (b.eyeWideLeft + b.eyeWideRight) / 2, inner: b.browInnerUp, outer: (b.browOuterUpLeft + b.browOuterUpRight) / 2 });
const stare = pick(mir, "V0_H0").map(f).filter((x) => x.wide > 0.3 || (x.inner > 0.25 && x.outer > 0.03));
console.log(`level V0 faces with raised brows or wide eyes: ${stare.length}, of which eyeWide>.3: ${stare.filter((x) => x.wide > 0.3).length}`);

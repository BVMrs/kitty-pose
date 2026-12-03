// Does demo/eval-hagrid.js (aspect=1) predict the app (which passes video w/h)? Recall of the REAL handFeatures()
// on HaGRID test hands of the 5 mapped gestures under: aspect 1 (today's eval), a fixed imputed aspect, and the true
// image aspect (EXIF-aware, from lab/exact-aspect-slices/sizes). usage: node run.mjs <annotations/test dir>
import fs from "node:fs";
import { handFeatures } from "../../memes.js";
const dir = process.argv[2], sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
const known = {};
for (const cls of Object.keys(MAP)) for (const it of JSON.parse(fs.readFileSync(`${sdir}/${cls}.json`)).items) {
  const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; known[it.id] = w / h; }
const modes = { "aspect=1 (today's eval)": () => 1, "fixed .75 (3:4)": () => 0.75, "fixed .5625 (9:16)": () => 0.5625, "true image aspect": (a) => a };
const hit = {}, n = {}, bins = {};
const pts = (lm) => lm.map(([x, y]) => ({ x, y }));
for (const cls of Object.keys(MAP)) {
  const j = JSON.parse(fs.readFileSync(`${dir}/${cls}.json`));
  for (const k in j) { const e = j[k]; if (e.labels.filter((l) => l === cls).length !== 1) continue;
    const lm = e.hand_landmarks?.[e.labels.indexOf(cls)]; if (!lm || lm.length !== 21 || !(k in known)) continue;
    const g = MAP[cls], A0 = known[k]; n[g] = (n[g] || 0) + 1;
    const bin = A0 < 0.7 ? "<.7" : A0 < 0.8 ? ".7-.8" : A0 < 1.2 ? ".8-1.2" : ">=1.2";
    for (const [m, f] of Object.entries(modes)) {
      const out = handFeatures([pts(lm)], null, f(A0)), ok = out[g] ? 1 : 0;
      (hit[m] ??= {})[g] = (hit[m][g] || 0) + ok;
      if (m.startsWith("true") || m.startsWith("aspect=1")) { const b = ((bins[m] ??= {})[bin] ??= {}); b[g] = b[g] || [0, 0]; b[g][0] += ok; b[g][1]++; }
    } }
}
console.log("n", JSON.stringify(n));
for (const m of Object.keys(modes)) console.log(m.padEnd(26), G.map((g) => `${g} ${(100 * hit[m][g] / n[g]).toFixed(1)}`).join("  "),
  "| max |gap to true| pts:", Math.max(...G.map((g) => Math.abs(100 * (hit[m][g] - hit["true image aspect"][g]) / n[g]))).toFixed(1));
for (const m of Object.keys(bins)) for (const b of Object.keys(bins[m])) console.log("bin", m.slice(0, 6), b.padEnd(6), G.map((g) => { const [h, t] = bins[m][b][g] || [0, 0]; return `${g} ${t ? (100 * h / t).toFixed(0) : "-"}(${t})`; }).join("  "));

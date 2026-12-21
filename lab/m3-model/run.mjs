// usage: node run.mjs rows.json variant.mjs... : first gesture of GESTURES fired per image by each (patched) memes.js on the
// app's REAL hand-model landmarks (lab/dup-real/rows.json: stills, IMAGE mode, true image aspect). Hand 0 only, as the eval.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const [rowsF, ...vs] = process.argv.slice(2);
const rows = JSON.parse(readFileSync(rowsF));
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
const TRUE = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const classes = [...new Set(rows.map((r) => r.cls))];
const res = {};
for (const v of vs) {
  const { handFeatures } = await import(resolve(v));
  const t = {};
  for (const r of rows) {
    const c = (t[r.cls] ??= { n: 0, found: 0, fire: {} });
    c.n++;
    if (!r.lm.length) continue;
    c.found++;
    const f = handFeatures([r.lm[0].map(([x, y]) => ({ x, y }))], null, r.aspect);
    const g = G.find((k) => f[k]) || "none";
    c.fire[g] = (c.fire[g] || 0) + 1;
  }
  res[v.split("/").pop().replace(".mjs", "")] = t;
}
const pct = (a, b) => (b ? (100 * a / b).toFixed(1) : "-");
for (const [name, t] of Object.entries(res)) {
  console.log(`\n== ${name}  (% of images with a hand found; recall also as % of all images)`);
  console.log("class     n  found  " + [...G, "none"].map((g) => g.padStart(8)).join(""));
  for (const c of classes) {
    const x = t[c];
    console.log(c.padEnd(8), String(x.n).padStart(3), String(x.found).padStart(5), "  " + [...G, "none"].map((g) => pct(x.fire[g] || 0, x.found).padStart(8)).join(""));
  }
}

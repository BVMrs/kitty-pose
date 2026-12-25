// Real handFeatures on every HaGRIDv2 test hand labelled `point` (finger aimed at the lens).
// usage: node annot.mjs ANNOTATION_DIR   (true aspect for the 500 images with known size; assumed 3:4 for all as a second column)
import { readFileSync } from "node:fs";
import { handFeatures, fingerState, MEMES, createChooser } from "../../memes.js";
const dir = process.argv[2];
const show = (rows) => {
  const c = {}; for (const r of rows) c[r] = (c[r] || 0) + 1;
  return Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${(100 * n / rows.length).toFixed(1)}%`).join(", ");
};
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
for (const cls of ["point"]) {
  const json = JSON.parse(readFileSync(`${dir}/${cls}.json`));
  const sizes = Object.fromEntries(JSON.parse(readFileSync(new URL(`../false-trigger-exact/sizes/${cls}.json`, import.meta.url))).items.map((i) => [i.id, i]));
  for (const [name, asp] of [["true aspect (sized sample)", (id) => sizes[id] && sizes[id].w / sizes[id].h], ["assumed 3:4 (all)", () => 0.75]]) {
    const fire = [], ext = [];
    for (const [id, e] of Object.entries(json)) e.labels.forEach((l, i) => {
      const h = e.hand_landmarks?.[i], a = asp(id);
      if (l !== cls || h?.length !== 21 || !a) return;
      const pts = h.map(([x, y]) => ({ x, y }));
      const f = handFeatures([pts], null, a), s = fingerState(pts, a);
      fire.push(G.find((g) => f[g]) || "none");
      ext.push(!s.index ? "index read as curled" : (s.middle || s.ring || s.pinky) ? "other finger read as extended" : "index only");
    });
    console.log(`${cls} | ${name} | n=${fire.length}\n  fires: ${show(fire)}\n  why:   ${show(ext)}`);
  }
}

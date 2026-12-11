// Recall of the real handFeatures vs hand size in the frame (HaGRID test, mapped classes, true image aspect).
// Usage: node lab/hand-size/size.mjs [annotations/test dir]
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
import { handFeatures } from "../../memes.js";
const dir = process.argv[2] || join(process.env.HAGRID_DIR || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2"), "annotations", "test");
const sdir = new URL("../exact-aspect-slices/sizes/", import.meta.url).pathname;
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const known = {};
for (const cls of Object.keys(MAP)) for (const it of JSON.parse(readFileSync(`${sdir}/${cls}.json`)).items) {
  const [w, h] = it.orient >= 5 ? [it.h, it.w] : [it.w, it.h]; known[it.id] = { a: w / h, W: w, H: h }; }
const rows = [];
for (const cls of Object.keys(MAP)) {
  const j = JSON.parse(readFileSync(join(dir, cls + ".json"), "utf8"));
  for (const id in j) {
    const e = j[id], k = known[id];
    if (!k || (e.labels || []).length !== 1 || e.labels[0] !== cls) continue;
    const h = (e.hand_landmarks || [])[0], bb = (e.bboxes || [])[0];
    if (!Array.isArray(h) || h.length !== 21 || !bb) continue;
    const pts = h.map(([x, y]) => ({ x, y }));
    const f = handFeatures([pts], undefined, k.a);
    // hand size in pixels of a 480-px-tall frame: landmark span wrist->middle MCP, aspect-correct
    const span = Math.hypot((pts[0].x - pts[9].x) * k.a, pts[0].y - pts[9].y);
    rows.push({ cls, g: MAP[cls], hit: f[MAP[cls]] === 1, span, bbH: bb[3], px: bb[3] * k.H });
  }
}
const q = (a, p) => a[Math.floor(p * (a.length - 1))];
const sorted = rows.map((r) => r.span).sort((a, b) => a - b);
console.log("mapped hands:", rows.length, " span quantiles 5/25/50/75/95:", [.05, .25, .5, .75, .95].map((p) => q(sorted, p).toFixed(3)).join(" "));
const edges = [0, .05, .08, .12, .2, 1];
console.log("\nrecall by wrist->midMCP span (fraction of image height); n in brackets");
const gs = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
console.log("span bin".padEnd(14) + gs.map((g) => g.padStart(14)).join(""));
for (let b = 0; b < edges.length - 1; b++) {
  let line = `${edges[b]}-${edges[b + 1]}`.padEnd(14);
  for (const g of gs) {
    const s = rows.filter((r) => r.g === g && r.span >= edges[b] && r.span < edges[b + 1]);
    line += (s.length ? `${(s.filter((r) => r.hit).length / s.length).toFixed(2)} [${s.length}]` : "-").padStart(14);
  }
  console.log(line);
}
console.log("\nshare of hands per bin:", edges.slice(0, -1).map((e, b) => (rows.filter((r) => r.span >= e && r.span < edges[b + 1]).length / rows.length * 100).toFixed(1) + "%").join(" "));

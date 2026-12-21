// usage: node close.mjs rows.json -> every frame whose 2 hands have wrist gap r<.3 (what today's dedupe would merge)
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync(process.argv[2]));
const sz = (h, a) => Math.hypot((h[9][0] - h[0][0]) * a, h[9][1] - h[0][1]);
for (const c of rows) c.frames.forEach((f, i) => { if (f.lm.length < 2) return; const [A, B] = f.lm, a = c.aspect, z = (sz(A, a) + sz(B, a)) / 2;
  const r = Math.hypot((A[0][0] - B[0][0]) * a, A[0][1] - B[0][1]) / z; if (r < .3) console.log(c.m, c.cls, c.file, "frame", i, "n_hands_per_frame", c.frames.slice(Math.max(0, i - 1), i + 2).map((x) => x.lm.length).join(""), "r", r.toFixed(2), "sizes", sz(A, a).toFixed(3), sz(B, a).toFixed(3), f.hd.map((h) => h.join(":")).join(" ")); });

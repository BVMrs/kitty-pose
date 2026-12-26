// usage: node lab/handsup-real/analyse.mjs ROWS.json [NEGATIVE_ROWS.json]. ROWS from ../chin-real/run.mjs on select.py crops.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { faceFeatures, handFeatures, createChooser, MEMES, validHand } from "../../memes.js";
const here = dirname(fileURLToPath(import.meta.url));
const load = (p) => JSON.parse(readFileSync(p, "utf8"));
const rows = new Map(load(process.argv[2]).map((r) => [r.file.slice(0, 3), r]));
const labels = readFileSync(join(here, "labels.tsv"), "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));
const face = (r) => { if (!r.lm) return undefined; const a = Array.from({ length: 478 }, () => ({ x: 0, y: 0 })); for (const [i, [x, y]] of Object.entries(r.lm)) a[i] = { x, y }; return a; };
const hands = (r) => r.hands.map((h) => h.map(([x, y, z]) => ({ x, y, z }))).filter(validHand);
const feats = (r) => { const lm = face(r); return { ...faceFeatures(r.b, lm), ...handFeatures(hands(r), lm, r.w / r.h) }; };
const shown = (f) => { const c = createChooser(); for (let t = 0; t <= 3000; t += 33) c.step(f, t); return c.current; };
// same duplicate rule as handFeatures
const dedupe = (hs, a) => { const d = (p, q) => Math.hypot((p.x - q.x) * a, p.y - q.y); return hs.filter((h, i) => !hs.slice(0, i).some((e) => d(h[0], e[0]) < 0.3 * d(e[0], e[9]))); };
// counterfactual "up": both wrists and middle knuckles above a face line
const LINES = { "forehead (app)": (lm) => lm[10].y, eyes: (lm) => (lm[33].y + lm[263].y) / 2, chin: (lm) => lm[152].y };
const upAt = (r, line) => { const lm = face(r); if (!lm) return 0; const y = LINES[line](lm);
  return dedupe(hands(r), r.w / r.h).filter((h) => h[0].y < y && h[9].y < y).length >= 2 ? 1 : 0; };
// counterfactual priority: hands-up beats every single-hand meme (priority-patch's not(handsUp))
const orig = MEMES.map((m) => m.score);
const patch = (on) => MEMES.forEach((m, i) => { m.score = on && ["think", "laugh-point", "point", "fistbump", "angry-fist", "shaka", "thumbs"].includes(m.id) ? (f) => orig[i](f) * (1 - f.handsUp) : orig[i]; });
const pct = (k, n) => `${k}/${n} (${n ? Math.round((100 * k) / n) : 0}%)`;
const tally = (xs) => Object.entries(xs.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ");
const all = labels.map(([i, label]) => { const r = rows.get(i); if (!r) throw new Error("no row " + i); return { i, label, r, f: feats(r) }; });
for (const [name, set] of [["all, both wrists above eyes", all], ["empty-handed cheer subset", all.filter((s) => s.label !== "other")]]) {
  const n = set.length, nh = (s) => dedupe(hands(s.r), s.r.w / s.r.h).length, face2 = set.filter((s) => s.r.lm && nh(s) >= 2);
  console.log(`\n== ${name} (n=${n})`);
  console.log("face found", pct(set.filter((s) => s.r.lm).length, n), "| hands found 0/1/2:", [0, 1, 2].map((k) => set.filter((s) => nh(s) === k).length).join("/"));
  console.log("face + 2 hands", pct(face2.length, n), "| handsUp", pct(set.filter((s) => s.f.handsUp).length, n), "| handsUp given face + 2 hands", pct(face2.filter((s) => s.f.handsUp).length, face2.length));
  for (const on of [false, true]) {
    patch(on); console.log(on ? "-- with not(handsUp) on single-hand memes" : "-- app as is");
    for (const line of Object.keys(LINES)) {
      const m = set.map((s) => shown({ ...s.f, handsUp: upAt(s.r, line) }));
      console.log(`  line=${line}: yippee ${pct(m.filter((x) => x === "yippee").length, n)} | shown: ${tally(m)}`);
    }
  }
  patch(false);
}
if (process.argv[3]) {
  const neg = load(process.argv[3]);
  console.log(`\nnegatives (${neg.length} hand-on-chin/cheek photos): handsUp by line:`, Object.keys(LINES).map((l) => `${l} ${neg.filter((r) => upAt(r, l)).length}`).join(", "));
}

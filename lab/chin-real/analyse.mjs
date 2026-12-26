// usage: node lab/chin-real/analyse.mjs ROWS.json. ROWS from run.mjs; labels.tsv index = image file number.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { faceFeatures, handFeatures, createChooser, fingerState } from "../../memes.js";
const here = dirname(fileURLToPath(import.meta.url));
const rows = new Map(JSON.parse(readFileSync(process.argv[2], "utf8")).map((r) => [r.file.slice(0, 3), r]));
const labels = readFileSync(join(here, "labels.tsv"), "utf8").trim().split("\n").slice(1).map((l) => l.split("\t"));
const face = (r) => { if (!r.lm) return undefined; const a = Array.from({ length: 478 }, () => ({ x: 0, y: 0 })); for (const [i, [x, y]] of Object.entries(r.lm)) a[i] = { x, y }; return a; };
const hands = (r) => r.hands.map((h) => h.map(([x, y, z]) => ({ x, y, z })));
const shown = (f) => { const c = createChooser(); for (let t = 0; t <= 3000; t += 33) c.step(f, t); return c.current; };
// near = closest listed hand point to chin landmark 152, in face heights (forehead 10 to chin)
const near = (r, pts) => { const lm = face(r), a = r.w / r.h, d = (p, q) => Math.hypot((p.x - q.x) * a, p.y - q.y);
  return Math.min(...hands(r).flatMap((h) => pts.map((i) => d(h[i], lm[152])))) / d(lm[10], lm[152]); };
const APP = [5, 9, 13, 8, 12], ALL = [...Array(21).keys()];
const pct = (k, n) => `${k}/${n} (${n ? Math.round((100 * k) / n) : 0}%)`;
const tally = (xs) => Object.entries(xs.reduce((m, x) => ((m[x] = (m[x] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(", ");
for (const lab of ["C", "K"]) {
  const set = labels.filter((l) => l[1] === lab).map(([i]) => { const r = rows.get(i); if (!r) throw new Error("no row " + i);
    const lm = face(r), f = { ...faceFeatures(r.b, lm), ...handFeatures(hands(r), lm, r.w / r.h) };
    return { i, r, f, meme: shown(f) }; });
  const n = set.length, both = set.filter((s) => s.r.lm && s.r.hands.length);
  console.log(`\n== ${lab} (n=${n})`);
  console.log("face found", pct(set.filter((s) => s.r.lm).length, n), "| hand found", pct(set.filter((s) => s.r.hands.length).length, n), "| both", pct(both.length, n));
  console.log("think shown", pct(set.filter((s) => s.meme === "think").length, n), "| of both-found", pct(both.filter((s) => s.meme === "think").length, both.length));
  console.log("shown:", tally(set.map((s) => s.meme)));
  const why = (s) => !s.r.lm ? (s.r.hands.length ? "no face" : "neither") : !s.r.hands.length ? "no hand" : s.meme === "think" ? "OK" :
    s.f.handAtChin <= 0.35 ? "too far from chin" : s.f.pointing ? "pointing veto" : s.f.jawOpen > 0.27 ? "jaw veto" : `outscored by ${s.meme}`;
  console.log("outcome:", tally(set.map(why)));
  const q = (xs) => [0.1, 0.5, 0.9].map((p) => xs.sort((a, b) => a - b)[Math.floor(p * (xs.length - 1))]?.toFixed(2)).join(" / ");
  console.log("handAtChin p10/50/90", q(both.map((s) => s.f.handAtChin)));
  console.log("near (knuckles+tips, app) p10/50/90", q(both.map((s) => near(s.r, APP))), "| any of 21", q(both.map((s) => near(s.r, ALL))));
  const fingers = both.map((s) => { const x = fingerState(hands(s.r)[0], s.r.w / s.r.h); return ["thumb", "index", "middle", "ring", "pinky"].map((k) => +x[k]).join(""); });
  console.log("finger patterns (TIMRP):", tally(fingers));
  // counterfactual: handAtChin from all 21 points (same ramp), everything else unchanged
  const cf = both.filter((s) => { const h = 1 - Math.max(0, Math.min(1, (near(s.r, ALL) - 0.15) / 0.35));
    return shown({ ...s.f, handAtChin: h, fist: h > 0.6 ? 0 : s.f.fist }) === "think"; });
  console.log("counterfactual any-of-21: think", pct(cf.length, n));
  const nv = both.filter((s) => shown({ ...s.f, pointing: 0 }) === "think");
  console.log("counterfactual no pointing (veto off): think", pct(nv.length, n));
  // counterfactual: the earlier priority-patch veto (think off when thumbsUp / shaka / openPalm)
  const pv = set.filter((s) => s.meme === "think" && shown({ ...s.f, handAtChin: (s.f.thumbsUp || s.f.shaka || s.f.openPalm) ? 0 : s.f.handAtChin }) !== "think");
  console.log("priority-patch veto: think lost", pv.length, "of", set.filter((s) => s.meme === "think").length, "->", tally(pv.map((s) => s.f.thumbsUp ? "thumbsUp" : s.f.shaka ? "shaka" : "openPalm")));
  // hand detection by face height as a fraction of image height (where a face was found)
  const fh = set.filter((s) => s.r.lm).map((s) => ({ h: face(s.r)[152].y - face(s.r)[10].y, hand: s.r.hands.length > 0, think: s.meme === "think" }));
  for (const [lo, hi] of [[0, 0.25], [0.25, 0.4], [0.4, 9]]) { const g = fh.filter((x) => x.h >= lo && x.h < hi);
    console.log(`face height ${lo}-${hi}: hand found`, pct(g.filter((x) => x.hand).length, g.length), "think", pct(g.filter((x) => x.think).length, g.length)); }
  if (process.env.PER) for (const s of set) console.log(s.i, why(s), s.meme, s.f.handAtChin.toFixed(2));
}

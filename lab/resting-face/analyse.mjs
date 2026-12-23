// usage: node lab/resting-face/analyse.mjs ROWS.json INFO.csv     (prints aggregates only; no per-person values)
import { readFileSync } from "node:fs";
import { createChooser, faceFeatures, handFeatures, MEMES } from "../../memes.js";
import { findDumps, frameFeatures, checkSegments } from "../../demo/face-trace.js";

const [rowsPath, infoPath] = process.argv.slice(2);
const rows = JSON.parse(readFileSync(rowsPath, "utf8"));
const info = Object.fromEntries(readFileSync(infoPath, "utf8").trim().split("\n").slice(1).map((l) => { const [id, age, sex, eth] = l.split(",").map((s) => s.trim()); return [id, { age: +age, sex, eth }]; }));
const noHands = handFeatures([], null);
const features = (d, b = d.b) => { const lm = []; for (const [i, [x, y]] of Object.entries(d.lm)) lm[i] = { x, y }; lm.length = 478; return { ...faceFeatures(b, lm), ...noHands }; };
const shown = (f) => { const c = createChooser(); for (let k = 0; k < 90; k++) c.step(f, k * 33); return c.current; };   // held 3 s
const calibrate = (b, base, k) => Object.fromEntries(Object.entries(b).map(([n, v]) => { const z = k * (base[n] ?? 0); return [n, Math.max(0, (v - z) / (1 - z))]; }));
const pct = (n, d) => `${(100 * n / d).toFixed(1)}%`;
const wilson = (n, d) => { const p = n / d, z = 1.96, c = (p + z * z / (2 * d)) / (1 + z * z / d), h = z * Math.sqrt(p * (1 - p) / d + z * z / (4 * d * d)) / (1 + z * z / d); return `[${(100 * (c - h)).toFixed(0)}-${(100 * (c + h)).toFixed(0)}]`; };
const tally = (a) => Object.entries(a.reduce((o, k) => ((o[k] = (o[k] || 0) + 1), o), {})).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${v}`).join(", ");
const conds = [...new Set(rows.map((r) => r.cond))];
const by = (mode, cond) => rows.filter((r) => r.cond === cond && r[mode]);

for (const mode of ["video", "still"]) {
  console.log(`\n## shown meme, ${mode.toUpperCase()} mode, no calibration (faces found / images)`);
  for (const c of conds) { const a = by(mode, c); console.log(`${c}: ${a.length}/${rows.filter((r) => r.cond === c).length}: ${tally(a.map((r) => shown(features(r[mode]))))}`); }
}
const mode = "video";
const neutral = by(mode, "neutral_front"), base = Object.fromEntries(neutral.map((r) => [r.id, r[mode].b]));
const wrong = neutral.filter((r) => shown(features(r[mode])) !== "stare");
console.log(`\n## resting face (neutral_front): not stare ${wrong.length}/${neutral.length} = ${pct(wrong.length, neutral.length)} ${wilson(wrong.length, neutral.length)}`);
for (const [name, key] of [["sex", (i) => i.sex], ["ethnicity", (i) => i.eth], ["age", (i) => (i.age < 25 ? "<25" : i.age < 32 ? "25-31" : "32+")]]) {
  const g = {}; for (const r of neutral) { const k = key(info[r.id]); (g[k] ??= { n: 0, w: 0 }).n++; if (wrong.includes(r)) g[k].w++; }
  console.log(`by ${name}: ` + Object.entries(g).map(([k, v]) => `${k} ${v.w}/${v.n} = ${pct(v.w, v.n)} ${wilson(v.w, v.n)}`).join("; "));
}
console.log("\n## neutral_front feature percentiles (50 / 75 / 90 / 98)");
const fs = neutral.map((r) => features(r[mode]));
for (const k of ["browInnerUp", "browOuterUp", "browDown", "frown", "eyeWide", "gazeSide", "squint", "smile", "jawOpen", "blink"]) {
  const v = fs.map((f) => f[k]).sort((a, b) => a - b); console.log(`${k}: ` + [0.5, 0.75, 0.9, 0.98].map((q) => v[Math.floor(q * (v.length - 1))].toFixed(2)).join(" / "));
}
const cry = neutral.filter((r) => shown(features(r[mode])) === "crying").map((r) => features(r[mode]));
console.log(`crying on neutral: ${cry.length}; frown>0.2: ${cry.filter((f) => f.frown > 0.2).length}; browInnerUp>0.3: ${cry.filter((f) => f.browInnerUp > 0.3).length}`);

console.log("\n## per-user neutral calibration (k = share of the own-neutral blendshape removed)");
console.log("k | neutral 3/4 views not stare (yaw/roll forced to 0) | smiling_front smile/smug | smiling 3/4 views smile/smug");
for (const k of [0, 0.5, 1]) {
  const run = (cond, r) => { const f = features(r[mode], calibrate(r[mode].b, base[r.id], k)); return shown(cond.includes("3quarter") ? { ...f, yaw: 0, roll: 0 } : f); };
  const set = (re) => conds.filter((c) => re.test(c)).flatMap((c) => by(mode, c).filter((r) => base[r.id]).map((r) => run(c, r)));
  const n = set(/^neutral.*3quarter/), s = set(/^smiling_front/), s3 = set(/^smiling.*3quarter/), happy = (a) => a.filter((m) => m === "smile" || m === "smug").length;
  const bad = n.filter((m) => m !== "stare");
  console.log(`${k} | ${bad.length}/${n.length} = ${pct(bad.length, n.length)} (${tally(bad)}) | ${happy(s)}/${s.length} = ${pct(happy(s), s.length)} | ${s3.length ? `${happy(s3)}/${s3.length}` : "not run"}`);
}

console.log("\n## committed expression clips, baseline = median of the neutral lead-in (t<0): segment checks");
for (const { dump } of findDumps(["test/fixtures/face"])) {
  const obj = (fr) => Object.fromEntries(dump.blendshapes.map((n, i) => [n, fr.b[i]]));
  const lead = dump.frames.filter((f) => f.t < 0 && f.b).map(obj);
  const med = Object.fromEntries(dump.blendshapes.map((n) => [n, lead.map((b) => b[n]).sort((a, b) => a - b)[lead.length >> 1]]));
  for (const k of [0, 0.5, 1]) {
    const c = createChooser();
    const w = dump.frames.map((fr) => { let cal = fr; if (fr.b) { const b = calibrate(obj(fr), med, k); cal = { ...fr, b: dump.blendshapes.map((n) => b[n]) }; } c.step(frameFeatures(dump, cal), fr.t * 1000); return c.current; });
    console.log(`${dump.clip.name} k=${k}: ` + checkSegments(dump, w).map((s) => `${[].concat(s.meme).join("|")} ${(100 * s.share).toFixed(0)}%${s.ok ? "" : " FAIL"}`).join(", "));
  }
}

// ---------- why neutral faces show close-stare, and why smiles are missed ----------
const q = (v) => { const s = [...v].sort((a, b) => a - b); return [0.1, 0.25, 0.5, 0.75, 0.9].map((p) => s[Math.floor(p * (s.length - 1))].toFixed(2)).join(" "); };
const med = (v) => [...v].sort((a, b) => a - b)[v.length >> 1].toFixed(2);
const cs = wrong.map((r) => features(r[mode])).filter((f) => shown(f) === "close-stare");
console.log(`\n## neutral close-stare (${cs.length}): median eyeWide ${med(cs.map((f) => f.eyeWide))}, browInnerUp ${med(cs.map((f) => f.browInnerUp))}, browOuterUp ${med(cs.map((f) => f.browOuterUp))}`);
const smiling = by(mode, "smiling_front"), sf = smiling.map((r) => features(r[mode]));
console.log(`\n## smiling_front percentiles 10 25 50 75 90\nsmile ${q(sf.map((f) => f.smile))}\nsquint ${q(sf.map((f) => f.squint))}\njawOpen ${q(sf.map((f) => f.jawOpen))}`);
const smileMeme = MEMES.find((m) => m.id === "smile"), orig = smileMeme.score;
const ramp = (x, lo, hi) => Math.max(0, Math.min(1, (x - lo) / (hi - lo)));
console.log("\n## smile ramp sweep (squint and pointing terms unchanged), shown meme after 3 s");
console.log("lo..hi | smiling_front smile/smug | resting neutral_front shows smile | neutral 3q views show smile | by ethnicity on smiling_front (groups n>=9)");
for (const lo of [0.45, 0.35, 0.3, 0.25, 0.2]) {
  const hi = lo + 0.35;
  smileMeme.score = (f) => ramp(f.smile, lo, hi) * (1 - ramp(f.squint, 0.5, 0.75)) * (1 - f.pointing);
  const happy = (r) => ["smile", "smug"].includes(shown(features(r[mode])));
  const g = {}; for (const r of smiling) { const e = info[r.id].eth; (g[e] ??= [0, 0])[1]++; if (happy(r)) g[e][0]++; }
  const n34 = conds.filter((c) => c.startsWith("neutral") && c.endsWith("3quarter")).flatMap((c) => by(mode, c)).filter((r) => shown({ ...features(r[mode]), yaw: 0, roll: 0 }) === "smile").length;
  console.log(`${lo}..${hi.toFixed(2)} | ${smiling.filter(happy).length}/${smiling.length} | ${neutral.filter((r) => shown(features(r[mode])) === "smile").length}/${neutral.length} | ${n34}/204 | ` +
    Object.entries(g).filter(([, v]) => v[1] >= 9).map(([e, v]) => `${e} ${v[0]}/${v[1]}`).join(", "));
}
smileMeme.score = orig;

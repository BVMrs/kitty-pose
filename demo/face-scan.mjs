#!/usr/bin/env node
// Feature scan over face dumps (see demo/face-dump.mjs --all-landmarks): which blendshape or landmark-geometry
// feature separates a "sad" clip from the others, and does a per-frame threshold on it stay quiet on neutral faces?
//
// Usage: node demo/face-scan.mjs DIR [--sad REGEX] [--neutral REGEX] [--top N]
//   DIR       folder of *.dump.json[.gz]; geometry features need dumps made with --all-landmarks (others: blendshapes only)
//   --sad     clip-name regex of the sad clips (default "sad"); every frame of those is a positive
//   --neutral clip-name regex of the neutral clips (default "neutral"); the threshold check runs on their frames
//   Negatives for the AUC are all frames of the non-sad clips.
// Output: per feature, the AUC of sad vs the others (folded: max(AUC, 1-AUC), "dir" says whether sad is higher or
// lower), then the per-frame threshold check: the threshold is the most extreme neutral-clip value in the sad
// direction, so it fires on 0 neutral frames; "beyond" is the share of sad frames past it.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findDumps } from "./face-trace.js";

// FaceMesh indices: 61/291 mouth corners, 13/14 inner lips, 17 lower lip, 152 chin, 107/336 inner brow ends,
// 133/362 inner eye corners, 159/145 and 386/374 eyelids, 234/454 cheek edges (face width), 1 nose tip.
export const GEOMETRY = ["mouthCornerDrop", "mouthWidth", "mouthOpen", "lipToChin", "innerBrowRaise", "browGap", "eyeOpen"];
export const NEED = [13, 14, 17, 61, 107, 133, 145, 152, 159, 234, 291, 336, 362, 374, 386, 454];

// lm: array indexed by landmark id of {x, y}; aspect = video width / height (x is scaled so distances are isotropic).
// Everything is divided by the cheek-to-cheek width, so it does not depend on how close the face is.
export function geometry(lm, aspect = 1) {
  if (!NEED.every((i) => lm[i])) return null;
  const P = (i) => ({ x: lm[i].x * aspect, y: lm[i].y });
  const d = (a, b) => Math.hypot(P(a).x - P(b).x, P(a).y - P(b).y);
  const w = d(234, 454);
  if (!(w > 0)) return null;
  const lipMid = (P(13).y + P(14).y) / 2, corners = (P(61).y + P(291).y) / 2;
  return {
    mouthCornerDrop: (corners - lipMid) / w,                       // > 0: corners below the lip centre (frown)
    mouthWidth: d(61, 291) / w,
    mouthOpen: d(13, 14) / w,
    lipToChin: d(17, 152) / w,                                      // chin boss pushed up (AU17) shortens it
    innerBrowRaise: ((P(133).y - P(107).y) + (P(362).y - P(336).y)) / 2 / w,
    browGap: d(107, 336) / w,                                       // AU4 (frown) narrows it
    eyeOpen: (d(159, 145) + d(386, 374)) / 2 / w,
  };
}

// Mann-Whitney AUC: P(random positive > random negative), ties count half.
export function auc(pos, neg) {
  if (!pos.length || !neg.length) return NaN;
  const all = [...pos.map((v) => [v, 1]), ...neg.map((v) => [v, 0])].sort((a, b) => a[0] - b[0]);
  let sum = 0;
  for (let i = 0; i < all.length;) {
    let j = i;
    while (j < all.length && all[j][0] === all[i][0]) j++;
    const mid = (i + j + 1) / 2;                                    // mean 1-based rank of the tie group
    for (let k = i; k < j; k++) if (all[k][1]) sum += mid;
    i = j;
  }
  return (sum - (pos.length * (pos.length + 1)) / 2) / (pos.length * neg.length);
}

// Per-frame feature rows of one dump: {blendshapes..., geometry...}.
export function frameRows(dump) {
  const [cw, ch] = dump.clip?.video || [];
  const aspect = cw / ch || 1;
  return dump.frames.map((fr) => {
    const row = {};
    if (fr.b) dump.blendshapes.forEach((n, k) => { row[n] = fr.b[k]; });
    if (fr.lm) {
      const lm = [];
      dump.landmarks.forEach((idx, k) => { const [x, y, z] = fr.lm[k]; lm[idx] = { x, y, z }; });
      Object.assign(row, geometry(lm, aspect) || {});
    }
    return row;
  });
}

// dumps: [{ name, rows }]. Returns one result per feature, best AUC first.
export function scan(dumps, { sad = new RegExp("sad", "i"), neutral = new RegExp("neutral", "i") } = {}) {
  const pos = dumps.filter((d) => sad.test(d.name)), neg = dumps.filter((d) => !sad.test(d.name));
  const neu = neg.filter((d) => neutral.test(d.name));
  const names = [...new Set(dumps.flatMap((d) => d.rows.flatMap((r) => Object.keys(r))))];
  const col = (ds, f) => ds.flatMap((d) => d.rows.map((r) => r[f]).filter((v) => v !== undefined));
  const out = [];
  for (const f of names) {
    const p = col(pos, f), n = col(neg, f);
    if (!p.length || !n.length) continue;
    const a = auc(p, n), dir = a >= 0.5 ? "high" : "low";
    const s = dir === "high" ? 1 : -1;                              // work in the sad direction
    const nv = col(neu, f).map((v) => s * v);
    const thr = nv.length ? nv.reduce((m, v) => Math.max(m, v), -Infinity) : NaN;
    const hit = (ds) => { const v = col(ds, f).map((x) => s * x); return v.length ? v.filter((x) => x > thr).length / v.length : NaN; };
    out.push({ feature: f, auc: Math.max(a, 1 - a), dir, threshold: s * thr, neutralFrames: nv.length,
      sadHit: nv.length ? hit(pos) : NaN, clipsHit: nv.length ? pos.filter((d) => hit([d]) > 0).length : NaN, sadClips: pos.length,
      sadFrames: p.length, otherFrames: n.length });
  }
  return out.sort((x, y) => y.auc - x.auc);
}

export function format(res, top = 15) {
  if (!res.length) return "no features: need at least one sad clip and one other clip";
  const r0 = res[0], na = (x, s) => (Number.isNaN(x) ? "n/a" : s);
  const lines = [`sad: ${r0.sadFrames} frames in ${r0.sadClips} clip(s); others: ${r0.otherFrames} frames; neutral frames for the threshold: ${r0.neutralFrames}`,
    "feature                    AUC  dir   threshold   beyond  sad clips hit"];
  for (const r of res.slice(0, top)) {
    lines.push(`${r.feature.padEnd(24)} ${r.auc.toFixed(3)}  ${r.dir.padEnd(4)} ${na(r.threshold, r.threshold.toFixed(4)).padStart(10)}` +
      ` ${na(r.sadHit, `${(r.sadHit * 100).toFixed(1)} %`).padStart(8)}  ${na(r.clipsHit, `${r.clipsHit}/${r.sadClips}`)}`);
  }
  return lines.join("\n");
}

function main(argv) {
  let dir, sad = "sad", neutral = "neutral", top = 15, bad = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--sad") sad = argv[++i];
    else if (argv[i] === "--neutral") neutral = argv[++i];
    else if (argv[i] === "--top") top = +argv[++i];
    else if (!argv[i].startsWith("--") && !dir) dir = argv[i];
    else bad = true;
  }
  if (!dir || bad || !Number.isInteger(top) || top < 1) { console.error("usage: node demo/face-scan.mjs DIR [--sad REGEX] [--neutral REGEX] [--top N]"); return 2; }
  const dumps = findDumps([resolve(dir)]).map(({ dump }) => ({ name: dump.clip.name, rows: frameRows(dump) }));
  if (!dumps.length) { console.error(`no dumps in ${dir}`); return 1; }
  const res = scan(dumps, { sad: new RegExp(sad, "i"), neutral: new RegExp(neutral, "i") });
  console.log(format(res, top));
  return res.length ? 0 : 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));

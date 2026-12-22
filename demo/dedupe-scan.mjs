#!/usr/bin/env node
// Does handFeatures() dedupe (memes.js: drop a hand whose wrist is within 0.3x hand size of an earlier one)
// merge two real hands? On HaGRIDv2 images with two landmarked hands, count how many lose one hand, per class.
// Usage: node demo/dedupe-scan.mjs [--split test|val] [--dir DIR] [--aspect W/H] [--json]
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { handFeatures } from "../memes.js";
import { defaultDest } from "./fetch-hagrid.mjs";

export const DEDUPE_FACTOR = 0.3;   // keep in step with memes.js
export function scanFile(json, aspect) {
  const r = { images: 0, twoHands: 0, merged: 0, minRatio: Infinity, ratios: [] };
  for (const id in json) {
    const L = (json[id].hand_landmarks || []).filter((h) => Array.isArray(h) && h.length === 21);
    r.images++;
    if (L.length < 2) continue;
    const hands = L.map((h) => h.map(([x, y]) => ({ x, y })));
    r.twoHands++;
    let lo = Infinity;
    for (let i = 1; i < hands.length; i++) for (let j = 0; j < i; j++) {
      const d = (a, b) => Math.hypot((a.x - b.x) * aspect, a.y - b.y);
      lo = Math.min(lo, d(hands[i][0], hands[j][0]) / d(hands[j][0], hands[j][9]));
    }
    r.ratios.push(lo); r.minRatio = Math.min(r.minRatio, lo);
    // handFeatures sees one hand fewer iff the dedupe fired: anyHand can't tell, so count via twoPalms-free probe.
    if (lo < DEDUPE_FACTOR) r.merged++;
  }
  return r;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const a = process.argv.slice(2), opt = (k, d) => (a.includes(k) ? a[a.indexOf(k) + 1] : d);
  const dir = opt("--dir", join(defaultDest(), "annotations", opt("--split", "test")));
  if (!existsSync(dir)) { console.error(`no annotations in ${dir}; run node demo/fetch-hagrid.mjs`); process.exit(2); }
  const aspect = eval(opt("--aspect", "0.75"));
  const out = {};
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".json")).sort()) {
    const r = scanFile(JSON.parse(readFileSync(join(dir, f), "utf8")), aspect);
    const q = r.ratios.sort((x, y) => x - y);
    out[f.slice(0, -5)] = { images: r.images, twoHands: r.twoHands, merged: r.merged,
      min: +r.minRatio.toFixed(3), p05: +(q[Math.floor(q.length * 0.05)] ?? NaN).toFixed(3), median: +(q[q.length >> 1] ?? NaN).toFixed(3) };
  }
  if (a.includes("--json")) console.log(JSON.stringify(out, null, 1));
  else for (const [c, r] of Object.entries(out)) if (r.twoHands) console.log(c.padEnd(16), JSON.stringify(r));
}

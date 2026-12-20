#!/usr/bin/env node
// M1 gesture eval: score handFeatures() from memes.js, unchanged, on HaGRIDv2 test-split hand landmarks.
//
// Dataset: HaGRIDv2, Kapitanov et al., "HaGRID - HAnd Gesture Recognition Image Dataset", WACV 2024,
// https://github.com/hukenovs/hagrid. Fetch it first with `node demo/fetch-hagrid.mjs`.
//
// Each of the 34 HaGRID classes falls into exactly one group:
//   - MAPPED: the class is one of our gestures (charter: like→thumbsUp, call→shaka, fist→fist, one→pointing,
//     palm/stop→openPalm). Scored for recall and precision.
//   - NONE: a distinct hand shape that should trigger no gesture. Its trigger rate is the false-trigger rate.
//   - AMBIGUOUS: a hand shape that a landmark rule cannot tell apart from a mapped gesture (e.g. dislike is a fist
//     with the thumb down). Firing on it is not a mistake, so it is not counted as a false trigger. Its rates are
//     still printed.
//   - no_gesture: reported on its own line (it is what the app sees between poses).
// Review (#32): the lab note's split (branch agents/lab) kept three_gun, little_finger and stop_inverted as
// look-alikes, which is the only split giving exactly 3,047 of 55,011 (5.5 %). A landmark rule does not confuse the
// first two with a mapped gesture (thumb+index+middle is not a pointing finger; a pinky-only hand is not a shaka),
// and hiding them would mask a regression (e.g. a relaxed shaka thumb test firing on little_finger). So three_gun
// and little_finger are now distinct (should fire none). stop_inverted stays a look-alike: it is "stop" with the
// fingers down, and openPalm legitimately fires on it (4.9 %). The headline number therefore no longer equals
// the lab note's 5.5 %.
//
// Prediction for one hand: the first of GESTURES that handFeatures([hand], null, aspect) fires, else "none".
// Hands without 21 landmarks (MediaPipe failed on them) are skipped and counted.
//
// Usage: node demo/eval-hagrid.js [--split val|test] [--dir DIR] [--json] [--aspect W/H] [--check [FILE]]
//   --check exits 1 when a per-class recall falls more than 0.01 below, or a false-trigger rate rises more than
//   0.005 above, the stored baseline in demo/thresholds.json (owner decision, issue #97).
//   DIR defaults to <fetch-hagrid dest>/annotations/<split> (test by default; tune on val; fetch val with fetch-hagrid.mjs --split val; $HAGRID_DIR or ~/.cache/agent-data/kitty-pose/hagrid-v2).

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { handFeatures } from "../memes.js";
import { defaultDest } from "./fetch-hagrid.mjs";

export const GESTURES = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
export const MAPPED = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
// class -> the mapped gesture it looks like to a landmark rule.
export const AMBIGUOUS = {
  dislike: "fist",          // thumb down, other fingers curled
  xsign: "fist",            // crossed forearms, closed hands
  grip: "fist",
  grabbing: "fist",
  point: "pointing",        // index out sideways (often read as fist)
  thumb_index: "pointing",  // L shape
  thumb_index2: "pointing",
  take_picture: "pointing", // thumb + index frame
  mute: "pointing",         // index on lips
  stop_inverted: "openPalm",// stop, fingers down (kept: it is "stop" turned over, and openPalm fires on it)
  timeout: "openPalm",      // flat hands in a T
  holy: "openPalm",         // palms together
  hand_heart: "openPalm",
  hand_heart2: "openPalm",
};
// Subset of AMBIGUOUS that a user would call the same pose as the mapped gesture; the rest are only the same to the rule
// and are reported as "known false triggers".
export const SAME_POSE = ["dislike", "point", "mute", "stop_inverted"];
export const NONE = ["four", "little_finger", "middle_finger", "ok", "peace", "peace_inverted", "rock", "three", "three2",
  "three3", "three_gun", "two_up", "two_up_inverted"];
export const BAND = [["9:16", 9 / 16], ["1:1", 1], ["16:9", 16 / 9]];
export const NO_GESTURE = "no_gesture";
export const ALL_CLASSES = [...Object.keys(MAPPED), ...Object.keys(AMBIGUOUS), ...NONE, NO_GESTURE].sort();

export function groupOf(cls) {
  if (cls in MAPPED) return "mapped";
  if (cls in AMBIGUOUS) return "ambiguous";
  if (NONE.includes(cls)) return "none";
  if (cls === NO_GESTURE) return "no_gesture";
  return null;
}

// aspect = image width / height. HaGRID landmarks are normalised per axis, so distances need it (memes.js).
export function predict(hand, aspect) {
  const f = handFeatures([hand], null, aspect);
  return GESTURES.find((g) => f[g]) || "none";
}

// Confusion counts {class: {prediction: n}} from one parsed annotation file (HaGRIDv2 format:
// {id: {labels: [...], hand_landmarks: [[[x, y] x21] | [], ...]}}). Only boxes labelled with the file's class count.
// opts.sizes {id: [width, height]}: aspect per image; a hand whose image has no size is counted in skip.noSize,
// never as aspect 1. Without sizes every hand is scored at opts.aspect (default 1, i.e. assumed square).
export function countFile(cls, json, conf = {}, skip = { noLandmarks: 0, noSize: 0 }, opts = {}) {
  skip.noSize ||= 0;
  const by = (skip.byClass ||= {}), c0 = (by[cls] ||= { skipped: 0, total: 0 });
  for (const id in json) {
    const e = json[id], L = e.hand_landmarks || [];
    (e.labels || []).forEach((lab, i) => {
      if (lab !== cls) return;
      c0.total++;
      const h = L[i];
      if (!Array.isArray(h) || h.length !== 21) { skip.noLandmarks++; c0.skipped++; return; }
      let aspect = opts.aspect ?? 1;
      if (opts.sizes) {
        const [w, hh] = opts.sizes[id] || [];
        if (!(w > 0 && hh > 0)) { skip.noSize++; return; }
        aspect = w / hh;
      }
      const p = predict(h.map(([x, y]) => ({ x, y })), aspect);
      const row = (conf[cls] ||= {});
      row[p] = (row[p] || 0) + 1;
    });
  }
  return { conf, skip };
}

const sum = (row = {}) => Object.values(row).reduce((a, b) => a + b, 0);
const fired = (row = {}) => sum(row) - (row.none || 0);
const ratio = (a, b) => (b ? a / b : NaN);

export function score(conf, byClass = {}) {
  const unknown = Object.keys(conf).filter((c) => !groupOf(c));
  if (unknown.length) throw new Error(`unknown HaGRID classes (add them to a group): ${unknown.join(", ")}`);
  const of = (g) => Object.keys(conf).filter((c) => groupOf(c) === g);
  const gestures = {};
  for (const g of GESTURES) {
    let n = 0, tp = 0, fp = 0;
    for (const [c, row] of Object.entries(conf)) {
      if (MAPPED[c] === g) { n += sum(row); tp += row[g] || 0; } else fp += row[g] || 0;
    }
    gestures[g] = { classes: Object.keys(MAPPED).filter((c) => MAPPED[c] === g), n, recall: ratio(tp, n),
      precision: ratio(tp, tp + fp) };
  }
  const rate = (classes) => {
    const n = classes.reduce((a, c) => a + sum(conf[c]), 0), t = classes.reduce((a, c) => a + fired(conf[c]), 0);
    return { n, triggered: t, rate: ratio(t, n) };
  };
  const perClass = (classes) => Object.fromEntries(classes.sort().map((c) => [c, { ...rate([c]), counts: conf[c] }]));
  // Per HaGRID class (palm and stop separate): scored hands, skipped/total, trigger rate, and recall for mapped classes.
  const classNames = [...new Set([...Object.keys(conf), ...Object.keys(byClass)])].sort();
  const perClassAll = Object.fromEntries(classNames.map((c) => {
    const sk = byClass[c] || { skipped: 0, total: sum(conf[c]) };
    const o = { group: groupOf(c), ...rate([c]), skipped: sk.skipped, total: sk.total,
      skipRate: ratio(sk.skipped, sk.total), counts: conf[c] || {} };
    if (c in MAPPED) { o.gesture = MAPPED[c]; o.recall = ratio((conf[c] || {})[MAPPED[c]] || 0, o.n); }
    return [c, o];
  }));
  const none = of("none"), amb = of("ambiguous"), ng = of("no_gesture");
  return {
    gestures,
    perClass: perClassAll,
    // The three false-trigger rates, side by side; there is no single "the" number.
    falseTriggerRates: { distinct: rate(none), noGesture: rate(ng), allNonMapped: rate([...none, ...ng, ...amb]) },
    knownFalseTriggers: amb.filter((c) => !SAME_POSE.includes(c) && fired(conf[c]) > 0).sort(),
    falseTrigger: { ...rate(none), classes: none.sort() },          // the headline number
    noGesture: rate(ng),
    noneWithNoGesture: rate([...none, ...ng]),                        // the lab note's 5.5 % used the old split (see header)
    allUnmapped: rate([...none, ...ng, ...amb]),                      // = the charter's literal "unmapped = none" (43 %)
    ambiguous: Object.fromEntries(Object.entries(perClass(amb)).map(([c, r]) => [c,
      { looksLike: AMBIGUOUS[c], samePose: SAME_POSE.includes(c), ...r }])),
    none: perClass([...none]),
  };
}

export function evaluateDir(dir, opts = {}) {
  const conf = {}, skip = { noLandmarks: 0, noSize: 0 };
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort();
  for (const fn of files) countFile(fn.slice(0, -5), JSON.parse(readFileSync(join(dir, fn), "utf8")), conf, skip, opts);
  const missing = ALL_CLASSES.filter((c) => !files.includes(`${c}.json`));
  return { dir, files: files.length, missing, skipped: skip.noLandmarks, noSize: skip.noSize,
    sizeSource: opts.sizes ? opts.sizesSource || "sizes" : `assumed aspect ${opts.aspect ?? 1}`, conf, ...score(conf, skip.byClass) };
}

const pct = (x) => (Number.isNaN(x) ? "  n/a" : `${(100 * x).toFixed(1).padStart(5)} %`);
const f3 = (x) => (Number.isNaN(x) ? "  n/a" : x.toFixed(3));

export function formatReport(r) {
  const out = [];
  out.push(`HaGRIDv2 test split: ${r.dir}`);
  out.push(`${r.files} class files, ${r.skipped} hands skipped (no 21 landmarks)` +
    (r.missing.length ? `, MISSING: ${r.missing.join(", ")}` : ""));
  out.push(`image sizes: ${r.sizeSource}; ${r.noSize || 0} hands had no known size (not scored)`);
  out.push("Recall is conditional on HaGRID's own MediaPipe landmarks existing for the hand (skipped hands are not scored),");
  out.push("so it is not end-to-end recall; skipped/total per class is listed below.");
  out.push("", "Mapped gestures (precision counts fires on every other class, look-alikes included)");
  out.push("gesture    HaGRID class     n      recall  precision");
  for (const [g, s] of Object.entries(r.gestures)) {
    out.push(`${g.padEnd(10)} ${s.classes.join("+").padEnd(12)} ${String(s.n).padStart(6)}   ${f3(s.recall)}   ${f3(s.precision)}`);
  }
  const line = (label, x) => `${label.padEnd(44)} ${pct(x.rate)}  (${x.triggered} of ${x.n})`;
  out.push("", "Per HaGRID class (recall = share firing the mapped gesture)");
  out.push("class          gesture     n      recall  skipped/total");
  for (const c of Object.keys(MAPPED)) {
    const p = r.perClass[c]; if (!p) continue;
    out.push(`${c.padEnd(14)} ${p.gesture.padEnd(10)} ${String(p.n).padStart(6)}   ${f3(p.recall)}   ${p.skipped}/${p.total}`);
  }
  const heavy = Object.entries(r.perClass).filter(([, p]) => p.skipRate >= 0.25).sort((a, b) => b[1].skipRate - a[1].skipRate);
  if (heavy.length) out.push("Classes where MediaPipe missed >= 25 % of hands (rates below are conditional on a found hand): " +
    heavy.map(([c, p]) => `${c} ${Math.round(100 * p.skipRate)} %`).join(", "));
  out.push("", "False triggers (a hand that fires any gesture); three rates, no single \"the\" number");
  out.push(line(`distinct classes (${r.falseTrigger.classes.length} hand-picked classes)`, r.falseTriggerRates.distinct));
  out.push(line("no_gesture", r.falseTriggerRates.noGesture));
  out.push(line("all non-mapped classes (charter's definition)", r.falseTriggerRates.allNonMapped));
  out.push(line("distinct + no_gesture (old lab-note split)", r.noneWithNoGesture));
  out.push("", `Look-alike (ambiguous) classes, not counted as false triggers (${Object.keys(r.ambiguous).length}):`);
  out.push("class          looks like   fires    n      top prediction   same pose to a user?");
  for (const [c, a] of Object.entries(r.ambiguous)) {
    const top = Object.entries(a.counts || {}).sort((x, y) => y[1] - x[1])[0] || ["-", 0];
    out.push(`${c.padEnd(14)} ${a.looksLike.padEnd(10)} ${pct(a.rate)} ${String(a.n).padStart(6)}   ${`${top[0]} ${top[1]}`.padEnd(16)} ${a.samePose ? "yes" : "no, only to the rule"}`);
  }
  out.push("Known false triggers (look-alikes that are not the same pose to a user): " +
    (r.knownFalseTriggers.map((c) => `${c} ${pct(r.ambiguous[c].rate).trim()}`).join(", ") || "none"));
  out.push("", "Distinct-gesture classes (should fire none):");
  for (const [c, a] of Object.entries(r.none)) out.push(`${c.padEnd(16)} ${pct(a.rate)}  (${a.triggered} of ${a.n})`);
  return out.join("\n");
}

const THRESHOLDS = fileURLToPath(new URL("./thresholds.json", import.meta.url));

// Compare a result with the stored baseline; returns the list of failure messages (empty = pass).
export function checkThresholds(r, t) {
  const fails = [], tol = t.tolerance;
  const recallOf = (c, g) => { const row = r.conf[c] || {}, n = sum(row); return ratio(row[g] || 0, n); };
  const classOf = { thumbsUp: ["like", "thumbsUp"], shaka: ["call", "shaka"], fist: ["fist", "fist"],
    pointing: ["one", "pointing"], palm: ["palm", "openPalm"], stop: ["stop", "openPalm"] };
  for (const [k, min] of Object.entries(t.recall)) {
    const v = recallOf(...classOf[k]);
    if (!(v >= min - tol.recallDrop)) fails.push(`recall ${k} ${f3(v)} < ${min} - ${tol.recallDrop}`);
  }
  const ft = { distinct: r.falseTrigger.rate, noGesture: r.noGesture.rate };
  for (const [k, max] of Object.entries(t.falseTrigger)) {
    if (!(ft[k] <= max + tol.falseTriggerRise)) fails.push(`false trigger ${k} ${f3(ft[k])} > ${max} + ${tol.falseTriggerRise}`);
  }
  return fails;
}

export function main(argv) {
  let dir = null, split = "test", json = false, check = null, sizesFile = join(defaultDest(), "sizes.json"), aspect = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--dir") dir = argv[++i];
    else if (argv[i] === "--split") split = argv[++i];
    else if (argv[i] === "--json") json = true;
    else if (argv[i] === "--sizes") sizesFile = argv[++i];
    else if (argv[i] === "--aspect") { aspect = Number(argv[++i]); if (!(aspect > 0)) { console.error("--aspect needs a positive number (width/height)"); return 2; } }
    else if (argv[i] === "--check") check = argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[++i] : THRESHOLDS;
    else { console.error(`unknown option ${argv[i]}\nusage: node demo/eval-hagrid.js [--split val|test] [--dir DIR] [--sizes sizes.json] [--aspect W/H] [--json] [--check [FILE]]`); return 2; }
  }
  if (!["val", "test"].includes(split)) { console.error(`unknown split ${split}`); return 2; }
  dir ||= join(defaultDest(), "annotations", split);
  if (!existsSync(dir)) { console.error(`no HaGRID annotations in ${dir}; run: node demo/fetch-hagrid.mjs`); return 1; }
  // With sizes.json ({id: [w, h]}) every hand gets its image's aspect. Without it the true aspect is unknown, so
  // report the band of plausible frames (portrait 9:16, square, landscape 16:9) instead of one number.
  const runs = [];
  // the stored baseline was measured at aspect 0.75 (dominant source shape, #94): --check without sizes or --aspect uses it
  if (check && !aspect && !existsSync(sizesFile)) aspect = 0.75;
  if (aspect) {
    runs.push(evaluateDir(dir, { aspect }));
  } else if (existsSync(sizesFile)) {
    runs.push(evaluateDir(dir, { sizes: JSON.parse(readFileSync(sizesFile, "utf8")), sizesSource: sizesFile }));
  } else {
    for (const [name, aspect] of BAND) runs.push({ name, ...evaluateDir(dir, { aspect }) });
  }
  if (json) console.log(JSON.stringify(runs.map(({ conf, ...rest }) => ({ ...rest, confusion: conf })), null, 1));
  else for (const r of runs) {
    if (r.name) console.log(`=== assumed aspect ${r.name} (no sizes.json at ${sizesFile}: true image sizes unknown) ===`);
    console.log(formatReport(r) + "\n");
  }
  for (const r of runs) {
    const empty = Object.entries(r.gestures).filter(([, s]) => !s.n).map(([g]) => g);
    if (empty.length) { console.error(`no scored hands for mapped gesture(s): ${empty.join(", ")}`); return 1; }
  }
  if (check) {
    const r = runs[0];
    const fails = checkThresholds(r, JSON.parse(readFileSync(check, "utf8")));
    for (const f of fails) console.error(`FAIL ${f}`);
    console.error(fails.length ? `check: ${fails.length} regression(s) against ${check}` : `check: ok against ${check}`);
    return fails.length ? 1 : 0;
  }
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = main(process.argv.slice(2));
}

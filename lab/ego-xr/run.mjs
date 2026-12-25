// usage: node lab/ego-xr/run.mjs DATADIR   (metadata.csv + mediapipe_keypoints.jsonl of travis-moore/egocentric-xr-hand-gestures)
// Scores the real memes.js (and the M3 thumb patch, applied to a temp copy) on an independent MediaPipe landmark video,
// per frame and replayed through the real chooser. No face in this data: a neutral face (all blendshapes 0) is assumed.
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as master from "../../memes.js";

const dir = process.argv[2];
const tmp = join(mkdtempSync(join(tmpdir(), "egoxr-")), "m3.mjs");
execFileSync("node", [new URL("../m3-candidate/patch.mjs", import.meta.url).pathname, new URL("../../memes.js", import.meta.url).pathname, tmp, ".2", ".6", ".25"]);
const m3 = await import(tmp);

const meta = readFileSync(join(dir, "metadata.csv"), "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
const kp = new Map(readFileSync(join(dir, "mediapipe_keypoints.jsonl"), "utf8").trim().split("\n").map((l) => { const r = JSON.parse(l); return [r.file_name, r.hands]; }));
// A step is every frame of one label with no gap over 10 s: short `transition` runs pause a step, they do not restart it.
const seen = {};
const frames = meta.map(([file, , , t, label]) => {
  if (!seen[label] || +t - seen[label].last > 10) seen[label] = { start: +t };
  seen[label].last = +t;
  if (!kp.has(file)) throw new Error("no keypoints row for " + file);
  return { file, t: +t, label, into: +t - seen[label].start, hands: kp.get(file).map((h) => h.landmarks.map(([x, y, z]) => ({ x, y, z }))) };
});
const SKIP = 1.5;   // seconds; the dataset's own scoring rule (human reaction to the prompt)
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm", "twoPalms"];
const WANT = { fist: "fist", open_palm: "openPalm", thumbs_up: "thumbsUp", point: "pointing", call_me: "shaka" };
const MEME = { fist: "fistbump", open_palm: "stop", thumbs_up: "thumbs", point: "point", call_me: "shaka" };
const ORDER = [...new Set(frames.map((f) => f.label))].filter((l) => l !== "transition");
const pct = (a, b) => (b ? (100 * a / b).toFixed(0) : "-").padStart(4);
const scored = (l) => frames.filter((f) => f.label === l && f.into >= SKIP);
const ASPECT = 16 / 9;

console.log("steps (label runs):", frames.filter((f, i) => !i || f.label !== frames[i - 1].label).map((f) => f.label).join(" "));
console.log("\n== A. per frame, % of frames WITH a hand (first 1.5 s of each step skipped). any hand fires the flag.");
for (const [name, mod, aspect] of [["master", master, ASPECT], ["m3 patch", m3, ASPECT], ["master, aspect=1", master, 1]]) {
  console.log(`\n-- ${name}\nlabel        frames hand%  2h% ` + G.map((g) => g.slice(0, 8).padStart(9)).join("") + "     none");
  for (const l of ORDER) {
    const fr = scored(l), w = fr.filter((f) => f.hands.length);
    const fl = w.map((f) => mod.handFeatures(f.hands, null, aspect));
    console.log(l.padEnd(12), String(fr.length).padStart(6), pct(w.length, fr.length), pct(w.filter((f) => f.hands.length > 1).length, w.length),
      G.map((g) => pct(fl.filter((x) => x[g]).length, w.length).padStart(9)).join(""), pct(fl.filter((x) => G.every((g) => !x[g])).length, w.length).padStart(8));
  }
}

console.log("\n== B. finger-state rates on master, % of hands (why a gesture misses)");
console.log("label        thumb index middle ring pinky  thumbHigh");
for (const l of ORDER) {
  const hs = scored(l).flatMap((f) => f.hands), st = hs.map((h) => ({ h, s: master.fingerState(h, ASPECT) }));
  console.log(l.padEnd(12), ["thumb", "index", "middle", "ring", "pinky"].map((k) => pct(st.filter((x) => x.s[k]).length, hs.length).padStart(5)).join(" "),
    pct(st.filter(({ h, s }) => h[4].y < h[2].y - s.size * 0.35).length, hs.length).padStart(8));
}

console.log("\n== C. whole video through the real chooser; % of scored time each meme is shown");
for (const [name, mod] of [["master", master], ["m3 patch", m3]]) {
  const c = mod.createChooser(), neutral = { ...mod.faceFeatures({}, null), face: true };
  for (const f of frames) { c.step({ ...neutral, ...mod.handFeatures(f.hands, null, ASPECT) }, f.t * 1000); f["shown_" + name] = c.current; }
  console.log(`\n-- ${name}\nlabel        expected   right%  first-right(s)  shown (% of scored time)`);
  for (const l of ORDER) {
    const fr = scored(l), want = MEME[l] || "stare", n = {};
    for (const f of fr) n[f["shown_" + name]] = (n[f["shown_" + name]] || 0) + 1;
    const first = frames.find((f) => f.label === l && f["shown_" + name] === want);
    console.log(l.padEnd(12), want.padEnd(10), pct(n[want] || 0, fr.length), (MEME[l] ? (first ? first.into.toFixed(2) : "never") : "-").padStart(10), "      ",
      Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${(100 * v / fr.length).toFixed(0)}`).join(", "));
  }
  let sw = 0; frames.forEach((f, i) => { if (i && f["shown_" + name] !== frames[i - 1]["shown_" + name]) sw++; });
  console.log("meme switches over the whole video:", sw);
}

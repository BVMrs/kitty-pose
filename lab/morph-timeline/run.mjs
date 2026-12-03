// Per-clip timeline of the shown meme (real chooser) and the raw top-scoring meme, on the committed real-face dumps.
// Usage: node lab/morph-timeline/run.mjs
import { createChooser, MEMES } from "../../memes.js";
import { findDumps, frameFeatures } from "../../demo/face-trace.js";
const dumps = findDumps(["test/fixtures/face"]);
for (const { path, dump } of dumps) {
  console.log("\n==", path.split("/").pop(), "frames", dump.frames.length, "segments", JSON.stringify(dump.segments.map(s=>[s.from,s.to,s.meme])));
  const c = createChooser(); const runs = []; const rawc = {}; let first = {};
  const scores = [];
  dump.frames.forEach((fr) => {
    const f = frameFeatures(dump, fr);
    c.step(f, fr.t * 1000);
    const sc = MEMES.map((m) => [m.id, m.score(f)]).sort((a, b) => b[1] - a[1]);
    const top = sc[0][1] > 0.05 ? sc[0][0] : "-";
    rawc[top] = (rawc[top] || 0) + 1;
    const cur = c.current;
    if (!runs.length || runs.at(-1).id !== cur) runs.push({ id: cur, t0: fr.t, n: 0 });
    runs.at(-1).n++;
    if (cur !== "stare" && !(cur in first)) first[cur] = fr.t;
    scores.push({ t: fr.t, sc });
  });
  console.log("shown runs:", runs.map((r) => `${r.id}@${r.t0.toFixed(2)}(${(r.n / 30).toFixed(2)}s)`).join(" "));
  console.log("raw top counts:", JSON.stringify(rawc));
  // time any non-default meme is shown and flashes <0.5s
  const dur = dump.frames.at(-1).t - dump.frames[0].t;
  const flash = runs.filter((r) => r.id !== "stare" && r.n / 30 < 0.5).map((r) => r.id + "@" + r.t0.toFixed(2));
  console.log("clip s", dur.toFixed(1), "short(<0.5s) non-default runs:", flash.join(" ") || "none");
}

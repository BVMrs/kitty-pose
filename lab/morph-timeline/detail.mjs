// Happy morph: raw scores of the top memes by frame between 1.0 and 2.6 s, plus the smile ramp, and anger/fear blendshape peaks.
import { createChooser, MEMES, faceFeatures } from "../../memes.js";
import { findDumps, frameFeatures } from "../../demo/face-trace.js";
for (const { path, dump } of findDumps(["test/fixtures/face"])) {
  const name = path.split("/").pop().split(".")[0].replace("hadjikhani2017-", "");
  const c = createChooser();
  const rows = dump.frames.map((fr) => { const f = frameFeatures(dump, fr); c.step(f, fr.t * 1000);
    const sc = Object.fromEntries(MEMES.map((m) => [m.id, m.score(f)])); return { t: fr.t, sc, ema: { ...c.ema }, cur: c.current, b: Object.fromEntries(dump.blendshapes.map((n, i) => [n, fr.b[i]])) }; });
  const peak = {}; for (const r of rows) for (const m in r.sc) if (r.sc[m] > (peak[m]?.v ?? 0)) peak[m] = { v: r.sc[m], t: r.t };
  console.log("\n==", name, "peak raw score per meme:", Object.entries(peak).filter(([, p]) => p.v > 0.15).map(([m, p]) => `${m} ${p.v.toFixed(2)}@${p.t.toFixed(1)}`).join("  "));
  if (name === "happy" || name === "fear") {
    const win = name === "happy" ? [1.4, 2.4] : [1.5, 3.2];
    for (const r of rows.filter((r) => r.t >= win[0] && r.t <= win[1] && Math.round(r.t * 30) % 3 === 0)) {
      const top = Object.entries(r.sc).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([m, v]) => `${m} ${v.toFixed(2)}`).join(", ");
      console.log(r.t.toFixed(2), "shown", r.cur.padEnd(11), "raw:", top, "| smile", ((r.b.mouthSmileLeft + r.b.mouthSmileRight) / 2).toFixed(2), "eyeWide", ((r.b.eyeWideLeft + r.b.eyeWideRight) / 2).toFixed(2), "jaw", r.b.jawOpen.toFixed(2));
    }
  }
}

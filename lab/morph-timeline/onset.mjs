// Latency from feature onset to shown meme on the happy and fear morphs, and the smile level where smug/smile hand over.
import { createChooser, MEMES } from "../../memes.js";
import { findDumps, frameFeatures } from "../../demo/face-trace.js";
for (const { path, dump } of findDumps(["test/fixtures/face"])) {
  const name = path.split("/").pop().split(".")[0].replace("hadjikhani2017-", "");
  const c = createChooser(); const ix = (n) => dump.blendshapes.indexOf(n);
  let onset = null, shown = {};
  for (const fr of dump.frames) {
    const f = frameFeatures(dump, fr); c.step(f, fr.t * 1000);
    const sm = (fr.b[ix("mouthSmileLeft")] + fr.b[ix("mouthSmileRight")]) / 2, bi = fr.b[ix("browInnerUp")];
    const drive = name === "happy" ? sm : bi;
    if (onset === null && fr.t > 0 && drive > 0.1) onset = { t: fr.t, drive };
    if (c.current !== "stare" && !(c.current in shown)) shown[c.current] = { t: fr.t, drive };
  }
  console.log(name, "driver>0.1 at", onset && onset.t.toFixed(2), "| first shown:", JSON.stringify(shown));
}

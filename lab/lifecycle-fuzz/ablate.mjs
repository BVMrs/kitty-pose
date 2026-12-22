// Is the fuzzer able to see each guard of the integrated patch? Remove one guard at a time and re-run.
// Usage: node lab/lifecycle-fuzz/ablate.mjs  (rewrites a temp copy of patches.mjs next to this file, then deletes it)
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const here = new URL(".", import.meta.url);
const patches = fs.readFileSync(new URL("patches.mjs", here), "utf8"), fuzz = fs.readFileSync(new URL("fuzz.mjs", here), "utf8");
const GUARDS = {
  "loop generation token": ["!running || g !== gen", "!running"],
  "try/catch in loop": ["} catch (e) { console.warn(e); }\\n\"]", "} finally {}\\n\"]"],
  "forget failed model load": ["modelsReady = null; got = 0; throw e;", "throw e;"],
  "stale getUserMedia is stopped": ["if (my !== camSeq) { s.getTracks().forEach((t) => t.stop()); return false; }", ""],
  "release cancels pending camera": ["camSeq++; started = false;", "started = false;"],
  "tracks follow document.hidden": ["stream?.getTracks().forEach((t) => (t.enabled = !document.hidden));", ""],
  "wake lock re-requested": ["if (run) navigator.wakeLock", "if (false) navigator.wakeLock"],
  "ended listener": ["{ release(); showIntro(", "{ void (0); void ("],
  "flip works while models load": ["if (!stream) return; try", "if (!running) return; try"],
};
const tmpP = new URL("patches.tmp.mjs", here), tmpF = new URL("fuzz.tmp.mjs", here);
try {
  for (const [name, [a, b]] of Object.entries(GUARDS)) {
    if (!patches.includes(a)) throw new Error("guard not found: " + name);
    fs.writeFileSync(tmpP, patches.replace(a, () => b));
    fs.writeFileSync(tmpF, fuzz.replace('"./patches.mjs"', '"./patches.tmp.mjs"').replace("Object.keys(VARIANTS)", '["integrated"]'));
    const out = execFileSync("node", [tmpF.pathname, "5000", "1"], { encoding: "utf8" });
    const lines = out.trim().split("\n");
    console.log(name.padEnd(34), lines[0].replace(/^== integrated: /, "").replace(" sequences violate something", ""), "|", lines.slice(1).map((l) => l.split(/\s+/)[0]).join(", "));
  }
} finally { fs.rmSync(tmpP, { force: true }); fs.rmSync(tmpF, { force: true }); }

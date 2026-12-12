// Patched chooser: copy of memes.js with one line changed (a step >STALL ms after the last drops the pending switch).
import fs from "node:fs";
const src = fs.readFileSync(new URL("../../memes.js", import.meta.url), "utf8");
const needle = "else if (!(dt > 0)) pending = null;";
if (!src.includes(needle)) throw new Error("memes.js changed; update needle");
const STALL = Number(process.env.STALL || 200);
const out = src.replace(needle, `else if (!(dt > 0) || dt > ${STALL}) pending = null;`);
fs.writeFileSync(new URL("./memes-patched.mjs", import.meta.url), out);

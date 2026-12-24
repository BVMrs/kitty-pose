// usage: node extract.mjs MASTER_MEMES PATCHED_MEMES OUT.jsonl (dir:<annotations/split> | rows:<rows.json> ...)
// One JSON line per hand: class, user, raw landmarks, image aspect, and the first gesture each real handFeatures fires.
import { readFileSync, readdirSync, openSync, writeSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";
const [m, p, out, ...srcs] = process.argv.slice(2);
const G = ["thumbsUp", "shaka", "fist", "pointing", "openPalm"];
const fns = await Promise.all([m, p].map(async (f) => (await import(pathToFileURL(resolve(f)))).handFeatures));
const fd = openSync(out, "w");
const emit = (cls, user, lm, a) => {
  const [r, q] = fns.map((h) => { const f = h([lm.map(([x, y]) => ({ x, y }))], null, a); return G.find((g) => f[g]) || "none"; });
  writeSync(fd, JSON.stringify({ c: cls, u: user, a, lm, r, q }) + "\n");
};
for (const s of srcs) {
  const [kind, path] = [s.slice(0, s.indexOf(":")), s.slice(s.indexOf(":") + 1)];
  if (kind === "dir") for (const f of readdirSync(path).filter((f) => f.endsWith(".json")).sort()) {
    const cls = f.slice(0, -5);
    for (const e of Object.values(JSON.parse(readFileSync(join(path, f), "utf8"))))
      (e.labels || []).forEach((l, i) => { const h = e.hand_landmarks?.[i]; if (l === cls && h?.length === 21) emit(cls, e.user_id, h, 0.75); });
  } else for (const r of JSON.parse(readFileSync(path, "utf8")))
    for (const h of r.lm.slice(0, 1)) if (h.length === 21) emit(r.cls, null, h.map((q) => (Array.isArray(q) ? q : [q.x, q.y])), r.aspect);
}

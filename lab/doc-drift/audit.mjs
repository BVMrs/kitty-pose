// Doc-vs-code drift audit: README / DEMO / CHARTER / CONTRIBUTING claims against the repo. Run from repo root.
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { MEMES } from "../../memes.js";
const out = [];
const note = (k, ok, msg) => out.push(`${ok ? "OK  " : "DRIFT"} ${k}: ${msg}`);
const read = (f) => readFileSync(f, "utf8");
const readme = read("README.md");
// 1. README table names every meme?  Count memes by kind and photos on disk.
const photos = MEMES.filter((m) => m.img), drawn = MEMES.filter((m) => !m.img);
note("memes", true, `${MEMES.length} memes, ${photos.length} photos, ${drawn.length} drawn: ${drawn.map((m) => m.id).join(",")}`);
for (const m of photos) if (!existsSync(m.img)) note("img", false, `${m.id} -> ${m.img} missing`);
const used = new Set(photos.map((m) => m.img.split("/")[1]));
const unused = readdirSync("assets").filter((f) => !used.has(f) && /\.(jpe?g|gif|png|webp)$/.test(f));
note("assets", !unused.length, `unreferenced files in assets/: ${unused.join(",") || "none"}`);
// 2. README drawn-cat list vs code
const row = readme.split("\n").find((l) => l.includes("drawn cats")) || "";
note("readme-drawn", true, `README says: ${row}`);
const ids = ["no.", "it's fine", "YIPPEE", "zzz", "huh?"];
for (const t of ids) if (!MEMES.some((m) => m.caption.includes(t.replace(/\.$/, "")) && !m.img)) note("readme-drawn", false, `caption ${t} not a drawn meme`);
// 3. README test claims
const tests = readdirSync("test").filter((f) => f.endsWith(".test.js"));
note("tests", true, `${tests.length} test files`);
for (const f of ["README.md", "docs/CHARTER.md", "docs/DEMO.md", "CONTRIBUTING.md"]) {
  const t = read(f);
  for (const m of t.matchAll(/\b(\d+) tests?\b/g)) note("test-count", false, `${f}: "${m[0]}" (check vs real count)`);
  for (const m of t.matchAll(/`((?:demo|test|lab|docs|vendor)\/[\w./-]+)`/g)) if (!/[*<{]/.test(m[1]) && !existsSync(m[1]) && !m[1].endsWith("/")) note("path", false, `${f}: ${m[1]} does not exist`);
  for (const m of t.matchAll(/`(?:npm run|npm) ([\w:-]+)`/g)) {
    const pk = JSON.parse(read("package.json")).scripts || {};
    if (!pk[m[1]] && m[1] !== "test") note("npm-script", false, `${f}: npm ${m[1]} not in package.json`);
  }
}
// 4. numeric timing claims
for (const f of ["README.md", "docs/CHARTER.md"]) for (const m of read(f).matchAll(/(about|~)\s*0\.2\s*s\b/g)) note("latency", false, `${f}: "${m[0]}" (measured dwell 220 ms + EMA ~235-270 ms)`);
console.log(out.join("\n"));

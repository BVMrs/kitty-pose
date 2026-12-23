// usage: CHROMIUM=... node lab/resting-face/run.mjs IMGROOT OUT.json
// IMGROOT/<condition>/<id>_<pose>.jpg. Headless Chromium runs the app's vendored face model (CPU delegate) on every image.
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
const [img, out] = process.argv.slice(2);
const imgAbs = resolve(img);
const list = readdirSync(imgAbs).sort().flatMap((c) => readdirSync(join(imgAbs, c)).sort().map((f) => `${c}/${f}`));
const mime = { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".wasm": "application/wasm" };
let finish; const done = new Promise((r) => (finish = r));
const srv = createServer((q, s) => {
  if (q.method === "POST") { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { s.end("ok"); if (q.url.endsWith("log")) console.error(b); else { writeFileSync(out, b); finish(); } }); return; }
  const u = decodeURIComponent(q.url.split("?")[0]).slice(1);
  if (u === "list.json") return s.end(JSON.stringify(list));
  const base = u.startsWith("img/") ? imgAbs : root;
  const p = u === "" ? join(here, "page.html") : resolve(base, u.startsWith("img/") ? u.slice(4) : u);
  if (!(p.startsWith(base + sep) || p.startsWith(root + sep)) || !existsSync(p)) { s.statusCode = 404; return s.end(); }
  s.setHeader("content-type", mime[p.slice(p.lastIndexOf("."))] || "application/octet-stream"); s.end(readFileSync(p));
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const prof = mkdtempSync(join(tmpdir(), "rest-"));
const ch = spawn(process.env.CHROMIUM || "chromium", ["--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", `--user-data-dir=${prof}`, `http://127.0.0.1:${srv.address().port}`], { stdio: "ignore" });
const t = setTimeout(() => { console.error("timeout"); ch.kill(); process.exit(1); }, 45 * 60e3);
await done; clearTimeout(t); ch.kill(); srv.close();
await new Promise((r) => setTimeout(r, 500)); rmSync(prof, { recursive: true, force: true });
console.log("wrote", out);

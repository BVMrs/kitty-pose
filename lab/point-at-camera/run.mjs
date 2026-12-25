// usage: CHROMIUM=... node run.mjs IMGDIR OUT.json   (copy of lab/m3-pinky/run.mjs, this page)
// Serves the repo root (memes.js), page.html and IMGDIR on 127.0.0.1; headless Chromium (CPU delegate) runs the app's
// real hand model (same wasm + float16 .task as app.js) over every image and POSTs the gestures handFeatures gives.
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
const [img, out] = process.argv.slice(2);
const imgAbs = resolve(img);
const list = readdirSync(imgAbs).flatMap((c) => readdirSync(join(imgAbs, c)).sort().map((f) => [c, f]));
const mime = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".html": "text/html", ".jpg": "image/jpeg" };
let finish; const done = new Promise((r) => (finish = r));
const srv = createServer((q, s) => {
  if (q.method === "POST") { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { writeFileSync(out, b); s.end("ok"); finish(); }); return; }
  const u = decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "");
  if (u === "list.json") return s.end(JSON.stringify(list));
  const p = u === "" ? join(here, "page.html") : u.startsWith("img/") ? join(imgAbs, u.slice(4)) : join(root, u);
  const ok = [imgAbs, root].some((d) => resolve(p).startsWith(d + sep) || resolve(p) === d + sep);
  if (!ok || p.includes("..") || !existsSync(p)) { s.statusCode = 404; return s.end(); }
  s.setHeader("content-type", mime[p.slice(p.lastIndexOf("."))] || "application/octet-stream"); s.end(readFileSync(p));
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const prof = mkdtempSync(join(tmpdir(), "mil-"));
const ch = spawn(process.env.CHROMIUM || "chromium", ["--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-logging=stderr", "--v=0", `--user-data-dir=${prof}`, `http://127.0.0.1:${srv.address().port}/`], { stdio: ["ignore", "ignore", "pipe"] });
ch.stderr.on("data", (d) => { const s = String(d); if (/CONSOLE/i.test(s)) process.stderr.write(s.slice(0, 300)); });
const t = setTimeout(() => { console.error("timeout"); process.exit(1); }, 25 * 60e3);
await done; clearTimeout(t); ch.kill(); srv.close(); console.log("wrote", out);

// usage: CHROMIUM=... node run.mjs IMGDIR OUT.json PKGDIR MODEL.task
// PKGDIR holds v0/ and v1/ (unpacked @mediapipe/tasks-vision 0.10.14 and 1.3.0). Serves the repo (memes.js), page.html, the packages
// and the images on 127.0.0.1, runs headless Chromium (CPU delegate) once per version, writes {v0:{...}, v1:{...}} to OUT.json.
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
const [img, out, pkg, model] = process.argv.slice(2);
const imgAbs = resolve(img), pkgAbs = resolve(pkg);
const list = readdirSync(imgAbs).flatMap((c) => readdirSync(join(imgAbs, c)).sort().map((f) => [c, f]));
const results = {};
for (const v of ["v0", "v1"]) {
  let finish; const done = new Promise((r) => (finish = r));
  const srv = createServer((q, s) => {
    if (q.method === "POST") { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { results[v] = JSON.parse(b); s.end("ok"); finish(); }); return; }
    const u = decodeURIComponent(q.url.split("?")[0]).replace(/^\/+/, "");
    if (u === "list.json") return s.end(JSON.stringify(list));
    if (u === "model/hand.task") return s.end(readFileSync(model));
    const p = u === "" ? join(here, "page.html") : u.startsWith("img/") ? join(imgAbs, u.slice(4)) : u.startsWith("pkg/") ? join(pkgAbs, u.slice(4)) : join(root, u);
    const ok = [imgAbs, pkgAbs, root, here].some((d) => resolve(p).startsWith(d + sep));
    if (!ok || p.includes("..") || !existsSync(p)) { s.statusCode = 404; return s.end(); }
    const ext = p.slice(p.lastIndexOf("."));
    s.setHeader("content-type", { ".js": "text/javascript", ".mjs": "text/javascript", ".html": "text/html", ".jpg": "image/jpeg", ".wasm": "application/wasm" }[ext] || "application/octet-stream");
    s.end(readFileSync(p));
  });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const ch = spawn(process.env.CHROMIUM || "chromium", ["--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-logging=stderr", "--v=0", `--user-data-dir=${mkdtempSync(join(tmpdir(), "mpu-"))}`, `http://127.0.0.1:${srv.address().port}/?v=${v}`], { stdio: ["ignore", "ignore", "pipe"] });
  ch.stderr.on("data", (d) => { const s = String(d); if (/CONSOLE/i.test(s)) process.stderr.write(s.slice(0, 300)); });
  const t = setTimeout(() => { console.error("timeout", v); process.exit(1); }, 20 * 60e3);
  await done; clearTimeout(t); ch.kill(); srv.close(); console.log(v, "done");
}
writeFileSync(out, JSON.stringify(results));

// usage: CHROMIUM=... node run.mjs IMGDIR OUT.json [rounds] [scenes]
// Times the app's vendored face and hand models (VIDEO mode, CPU delegate) in headless Chromium. Server as in model-in-loop.
// Times the app's vendored face and hand models (VIDEO mode, CPU delegate) in headless Chromium. Server as in model-in-loop.
import { createServer } from "node:http";
import { readFileSync, readdirSync, writeFileSync, existsSync, mkdtempSync } from "node:fs";
import { spawn } from "node:child_process";
import { join, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { tmpdir } from "node:os";
const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "../..");
const [img, out, rounds = "12", scenes = "8"] = process.argv.slice(2);
const imgAbs = resolve(img);
const list = readdirSync(imgAbs).sort();
const mime = { ".js": "text/javascript", ".html": "text/html", ".mjs": "text/javascript", ".jpg": "image/jpeg", ".wasm": "application/wasm" };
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
const prof = mkdtempSync(join(tmpdir(), "infer-"));
const ch = spawn(process.env.CHROMIUM || "chromium", ["--headless=new", "--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--enable-logging=stderr", "--v=0", `--user-data-dir=${prof}`, `http://127.0.0.1:${srv.address().port}/?rounds=${rounds}&scenes=${scenes}`], { stdio: ["ignore", "ignore", "pipe"] });
ch.stderr.on("data", (d) => { const s = String(d); const m = /"(scenes \d+|round \d+|Uncaught[^"]*)"/.exec(s); if (m) console.log(m[1]); });
const t = setTimeout(() => { console.error("timeout"); process.exit(1); }, 100 * 60e3);
await done; clearTimeout(t); ch.kill(); srv.close(); console.log("wrote", out);

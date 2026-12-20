// Read-only HEAD of every file sw.js precaches on the public site; prints cache-control/etag per path.
import { readFileSync } from "node:fs";
const base = process.argv[2] || "https://bvmrs.github.io/kitty-pose/";
const sw = readFileSync(new URL("../../sw.js", import.meta.url), "utf8");
const vendor = JSON.parse(sw.match(/const VENDOR = (\[[\s\S]*?\]);/)[1].replace(/\/\/.*$/gm, ""));
const shellSrc = sw.match(/const SHELL = \[([\s\S]*?)\];\nconst NET/)[1];
const own = [...shellSrc.matchAll(/"([^"]+\.(?:html|css|js|webmanifest|svg))"/g)].map((m) => m[1]);
const photos = [...shellSrc.matchAll(/"([\w-]+\.(?:jpg|gif))"/g)].map((m) => "assets/" + m[1]);
const paths = ["./", ...own.filter((p) => p !== "./"), ...photos, ...vendor.map((f) => "vendor/" + f)];
const out = [];
for (const p of paths) {
  const r = await fetch(new URL(p, base), { method: "HEAD" });
  out.push({ path: p, status: r.status, cc: r.headers.get("cache-control"), etag: !!r.headers.get("etag"), lm: !!r.headers.get("last-modified") });
}
console.table(out);
console.log("distinct cache-control:", [...new Set(out.map((o) => o.cc))]);

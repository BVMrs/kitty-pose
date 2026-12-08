// Static audit: same-origin files the page can request vs sw.js SHELL vs disk. Usage: node audit.mjs <repo-root>
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
const root = process.argv[2] || ".";
const rd = (f) => readFileSync(join(root, f), "utf8");
const sw = rd("sw.js"), html = rd("index.html"), css = rd("style.css"), man = JSON.parse(rd("manifest.webmanifest")), memes = rd("memes.js");
// SHELL: evaluate the literal
const shellSrc = sw.slice(sw.indexOf("const SHELL = ") + 14, sw.indexOf("// Must match app.js"));
const SHELL = new Set(eval(shellSrc.trim().replace(/;$/, "")).map((s) => s.replace(/^\.\//, "")).concat([]));
const refs = new Map(); const add = (f, why) => f && !/^(https?:|data:|#)/.test(f) && refs.set(f.replace(/^\.\//, ""), why);
for (const m of html.matchAll(/(?:href|src)="([^"]+)"/g)) add(m[1], "index.html");
for (const m of css.matchAll(/url\(["']?([^)"']+)/g)) add(m[1], "style.css");
for (const i of man.icons || []) add(i.src, "manifest icons");
add(man.start_url, "manifest start_url");
for (const m of memes.matchAll(/img:\s*"([^"]+)"/g)) add(m[1], "memes.js");
for (const m of rd("app.js").matchAll(/from "(\.\/[^"]+)"/g)) add(m[1], "app.js import");
const rows = [...refs].map(([f, why]) => ({ f, why, disk: f === "" || existsSync(join(root, f)), shell: SHELL.has(f) || SHELL.has(f === "" ? "./" : f) }));
console.log("file | referenced by | on disk | in SHELL");
for (const r of rows) console.log(`${r.f || "(root)"} | ${r.why} | ${r.disk} | ${r.shell}`);
console.log("\nreferenced, not precached:", rows.filter((r) => !r.shell).map((r) => r.f));
console.log("referenced, missing on disk:", rows.filter((r) => !r.disk).map((r) => r.f));
console.log("in SHELL, missing on disk:", [...SHELL].filter((f) => f !== "" && f !== "." && !existsSync(join(root, f))));
const assets = readdirSync(join(root, "assets")).map((a) => "assets/" + a);
console.log("assets on disk, unreferenced:", assets.filter((a) => !refs.has(a)));

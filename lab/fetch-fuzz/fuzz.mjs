// Adversarial tests of demo/fetch-hagrid.mjs (master). usage: node fuzz.mjs <repo root>
// Local HTTP server serves crafted zips with Range support; each case calls fetchHagrid() in a scratch dir.
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync, readdirSync, existsSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { deflateRawSync } from "node:zlib";
const root = resolve(process.argv[2] || ".");
const M = await import(pathToFileURL(join(root, "demo/fetch-hagrid.mjs")));
const { crc32, fetchHagrid, manifest } = M;
const sha = (s) => createHash("sha256").update(s).digest("hex");
const RANGE = new RegExp("bytes=(\\d+)-(\\d+)");

// entries: {name, data(Buffer), comp?(Buffer), crc?, size?}
function makeZip(entries) {
  const locals = [], centrals = []; let offset = 0;
  for (const e of entries) {
    const n = Buffer.from(e.name), comp = e.comp ?? deflateRawSync(e.data);
    const crc = e.crc ?? crc32(e.data), size = e.size ?? e.data.length;
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0); lh.writeUInt16LE(8, 8); lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18); lh.writeUInt32LE(size, 22); lh.writeUInt16LE(n.length, 26);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0); ch.writeUInt16LE(8, 10); ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20); ch.writeUInt32LE(size, 24); ch.writeUInt16LE(n.length, 28); ch.writeUInt32LE(offset, 42);
    locals.push(lh, n, comp); centrals.push(ch, n); offset += 30 + n.length + comp.length;
  }
  const cd = Buffer.concat(centrals), eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(entries.length, 8); eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12); eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, eocd]);
}
const good = (n, t) => ({ name: `annotations/test/${n}.json`, data: Buffer.from(t) });
const pinOf = (es) => sha(manifest(es.map((e) => ({ name: e.name, sha256: sha(e.data) }))));

let zip = Buffer.alloc(0), hook = null;
const server = createServer((req, res) => {
  if (hook && hook(req, res)) return;
  const m = RANGE.exec(req.headers.range || "");
  if (req.method === "HEAD" || !m) { res.writeHead(200, { "Content-Length": zip.length }); return res.end(req.method === "HEAD" ? undefined : zip); }
  const s = +m[1], e = Math.min(+m[2], zip.length - 1);
  res.writeHead(206, { "Content-Length": e - s + 1 }); res.end(zip.subarray(s, e + 1));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${server.address().port}/a.zip`;
const tmp = mkdtempSync(join(tmpdir(), "ff-"));
const results = [];
const rec = (name, verdict, note) => { results.push({ name, verdict, note }); console.log(`${verdict.padEnd(5)} ${name} -- ${note}`); };
const GOOD = [good("a", '{"x":1}'), good("b", '{"y":2}'), good("c", '{"z":3}')];
const PIN = pinOf(GOOD);
const sandbox = (name) => mkdtempSync(join(tmp, name + "-"));
const attempt = async (opts) => { try { return { ok: true, r: await fetchHagrid({ url, ...opts }) }; } catch (e) { return { ok: false, msg: String(e.message).split("\n")[0].slice(0, 90) }; } };

// 1. baseline
zip = makeZip(GOOD);
{ const r = await attempt({ dest: join(sandbox("h"), "out"), expect: PIN }); rec("baseline fetch", r.ok ? "ok" : "BUG", r.ok ? "fetched" : r.msg); }

// 2. dest = existing dir holding unrelated user files
{ const d = sandbox("user"); writeFileSync(join(d, "precious.txt"), "keep me"); const r = await attempt({ dest: d, expect: PIN });
  const kept = existsSync(join(d, "precious.txt"));
  rec("dest = existing dir with unrelated files", kept ? "ok" : "BUG", kept ? "kept" : `unrelated file silently deleted (fetch ${r.ok ? "succeeded" : "failed: " + r.msg})`); }

// 3. dest "." (= cwd) and ""
for (const dd of [".", ""]) {
  const d = sandbox("cwd"); writeFileSync(join(d, "precious.txt"), "keep me"); const old = process.cwd(); process.chdir(d);
  const r = await attempt({ dest: dd, expect: PIN }); process.chdir(old);
  const kept = existsSync(join(d, "precious.txt"));
  rec(`dest ${JSON.stringify(dd)} (resolves to cwd)`, kept ? "ok" : "BUG", kept ? "kept" : `cwd contents wiped (${r.ok ? "fetch ok" : r.msg})`);
}

// 4. one worker fails while others are still writing: leaked .part dir?
{ const parent = sandbox("leak"); const many = Array.from({ length: 12 }, (_, i) => good("f" + i, JSON.stringify({ i, pad: "x".repeat(2000) })));
  zip = makeZip([{ ...good("zbad", "{}"), crc: 1 }, ...many]);
  let n = 0;
  hook = (req, res) => { const m = RANGE.exec(req.headers.range || ""); if (m && n++ > 3) { setTimeout(() => { res.writeHead(206, { "Content-Length": +m[2] - +m[1] + 1 }); res.end(zip.subarray(+m[1], +m[2] + 1)); }, 30); return true; } return false; };
  const r = await attempt({ dest: join(parent, "out"), expect: null, concurrency: 4 });
  await new Promise((r) => setTimeout(r, 600)); hook = null;
  const left = readdirSync(parent);
  rec("worker fails (bad CRC) while others write", left.length === 0 ? "ok" : "BUG", `error "${r.msg}"; leftovers in parent: ${JSON.stringify(left)}`); zip = makeZip(GOOD); }

// 5. deflate bomb
{ const bomb = deflateRawSync(Buffer.alloc(400 * 1024 * 1024));
  zip = makeZip([{ name: "annotations/test/bomb.json", data: Buffer.from("0123456789"), comp: bomb }]);
  const before = process.memoryUsage().rss; let peak = before;
  const iv = setInterval(() => { peak = Math.max(peak, process.memoryUsage().rss); }, 5);
  const r = await attempt({ dest: join(sandbox("bomb"), "out"), expect: null }); clearInterval(iv); peak = Math.max(peak, process.memoryUsage().rss);
  const mb = Math.round((peak - before) / 1048576);
  rec("deflate bomb (declared 10 B, inflates to 400 MB)", mb < 100 ? "ok" : "BUG", `rejected: "${r.msg}", after inflating it: rss +${mb} MB`); zip = makeZip(GOOD); }

// 6. upper-case pin
{ const r = await attempt({ dest: join(sandbox("up"), "out"), expect: PIN.toUpperCase() });
  rec("--expect in UPPER case", r.ok ? "ok" : "BUG", r.ok ? "accepted" : `rejected a correct pin: "${r.msg}"`); }

// 7. duplicate entry
{ zip = makeZip([...GOOD, good("a", '{"x":999}')]);
  const r = await attempt({ dest: join(sandbox("dup"), "out"), expect: PIN });
  rec("duplicate entry name in zip", !r.ok ? "ok" : "BUG", r.ok ? "accepted" : r.msg); zip = makeZip(GOOD); }

// 8. path-ish entry names
{ zip = makeZip([good("a", "{}"), { name: "annotations/test/..%2f..%2fx.json", data: Buffer.from("{}") }, { name: "annotations/test/..\\..\\y.json", data: Buffer.from("{}") }]);
  const parent = sandbox("path"); await attempt({ dest: join(parent, "out"), expect: null });
  const escaped = readdirSync(parent).filter((x) => x !== "out");
  rec("path-ish entry names", escaped.length === 0 ? "ok" : "BUG", `files outside dest: ${JSON.stringify(escaped)}`); zip = makeZip(GOOD); }

// 9. poisoned SHA256SUMS with ../
{ const parent = sandbox("pz"); const d = join(parent, "out"); await attempt({ dest: d, expect: PIN });
  writeFileSync(join(parent, "outside.json"), "hi"); writeFileSync(join(d, "SHA256SUMS"), `${sha("hi")}  ../outside.json\n`);
  const v = M.verifyDir(d);
  rec("verifyDir follows ../ in SHA256SUMS", "info", v ? "hashes a file outside dest (cache is local, low risk)" : "refused"); }

// 10. cache with extra unlisted file; truncated SHA256SUMS
{ const parent = sandbox("cache"); const d = join(parent, "out"); await attempt({ dest: d, expect: PIN });
  writeFileSync(join(d, "annotations/test/extra.json"), "{}"); const r1 = await attempt({ dest: d, expect: PIN });
  rec("extra unlisted file in cache", r1.ok && r1.r.skipped ? "BUG" : "ok", r1.ok && r1.r.skipped ? "skipped as up to date, a directory-reading eval would include extra.json" : "re-fetched");
  const sums = readFileSync(join(d, "SHA256SUMS"), "utf8").split("\n").filter(Boolean); writeFileSync(join(d, "SHA256SUMS"), sums.slice(0, 2).join("\n") + "\n");
  const r2 = await attempt({ dest: d, expect: PIN });
  rec("SHA256SUMS truncated to 2 of 3 lines", r2.ok && !r2.r.skipped ? "ok" : "BUG", r2.ok ? (r2.r.skipped ? "wrongly skipped" : "re-fetched") : r2.msg); }

// 11. HEAD lies; shifted 206 body; bogus Content-Range
{ hook = (req, res) => { if (req.method === "HEAD") { res.writeHead(200, { "Content-Length": zip.length + 1000 }); res.end(); return true; } return false; };
  const r = await attempt({ dest: join(sandbox("lie"), "out"), expect: PIN }); hook = null;
  rec("HEAD Content-Length larger than file", !r.ok ? "ok" : "BUG", r.ok ? "accepted" : r.msg); }
{ hook = (req, res) => { const m = RANGE.exec(req.headers.range || ""); if (!m) return false; const s = +m[1] + 1, e = +m[2] + 1; res.writeHead(206, { "Content-Length": e - s + 1 }); res.end(zip.subarray(s, e + 1)); return true; };
  const r = await attempt({ dest: join(sandbox("shift"), "out"), expect: PIN }); hook = null;
  rec("206 body shifted by one byte", !r.ok ? "ok" : "BUG", r.ok ? "accepted" : r.msg); }

// 12. a failed fetch must keep the previous good cache
{ const parent = sandbox("ren"); const d = join(parent, "out"); await attempt({ dest: d, expect: PIN });
  zip = makeZip([...GOOD.slice(0, 2), good("c", '{"z":4}')]);
  await attempt({ dest: d, expect: PIN });
  const ok = existsSync(join(d, "SHA256SUMS")) && M.verifyDir(d) === PIN;
  rec("changed upstream + same pin keeps previous good cache", ok ? "ok" : "BUG", ok ? "kept" : "good cache gone"); zip = makeZip(GOOD); }

// 13. 0-byte entry
{ zip = makeZip([good("a", "")]); const r = await attempt({ dest: join(sandbox("empty"), "out"), expect: null });
  rec("0-byte JSON entry with --no-verify", "info", r.ok ? "accepted (eval fails later in JSON.parse)" : r.msg); zip = makeZip(GOOD); }

server.close();
const c = (v) => results.filter((r) => r.verdict === v).length;
console.log(`\n${c("BUG")} BUG, ${c("ok")} ok, ${c("info")} info`);
process.exit(0);

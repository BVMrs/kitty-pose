// Runs the REAL picSet()/picsLoad() source from app.js against a fake IndexedDB with spec-like async commit and a byte quota.
import fs from "node:fs"; import vm from "node:vm";
const src = fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8");
const grab = (a, b) => src.slice(src.indexOf(a), src.indexOf(b));
const code = grab("const custom = {}", "// ---------- rendering");
function makeIDB(quotaBytes) {
  const store = new Map(); let used = 0;
  const mkReq = () => ({});
  const db = { transaction(_n, mode) {
    const tx = { error: null, oncomplete: null, onabort: null, pending: 0 };
    const sched = (fn) => { tx.pending++; queueMicrotask(() => setTimeout(() => { fn(); tx.pending--; }, 1)); };
    tx.objectStore = () => ({
      put(v, k) { const r = mkReq(); sched(() => { const old = store.get(k)?.size ?? 0;
          if (used - old + v.size > quotaBytes) { tx.error = "QuotaExceededError"; return; }  // tx aborts, put never persists
          used += v.size - old; store.set(k, v); r.result = k; r.onsuccess?.(); }); return r; },
      delete(k) { const r = mkReq(); sched(() => { used -= store.get(k)?.size ?? 0; store.delete(k); }); return r; },
      getAllKeys() { const r = mkReq(); setTimeout(() => { r.result = [...store.keys()]; r.onsuccess?.(); }, 1); return r; },
      get(k) { const r = mkReq(); setTimeout(() => { r.result = store.get(k); r.onsuccess?.(); }, 1); return r; },
      createObjectStore() {} });
    return tx; } };
  return { db, store };
}
async function scenario(name, quotaMB, sizesMB) {
  const { db, store } = makeIDB(quotaMB * 1e6);
  let n = 0;
  const URLs = { createObjectURL: () => "blob:" + ++n, revokeObjectURL() {} };
  const sandbox = { indexedDB: { open() { const r = {}; setTimeout(() => { r.result = db; r.onsuccess(); }, 0); return r; } },
    URL: URLs, console };
  vm.createContext(sandbox); vm.runInContext(code + ";this.picSet=picSet;this.picsLoad=picsLoad;this.custom=custom;", sandbox);
  const ids = sizesMB.map((_, i) => "m" + i);
  for (let i = 0; i < ids.length; i++) await sandbox.picSet(ids[i], { size: sizesMB[i] * 1e6 });
  await new Promise((r) => setTimeout(r, 30));            // let transactions settle
  const shown = Object.keys(sandbox.custom).length, persisted = store.size;
  console.log(`${name}: user picked ${ids.length}, UI shows ${shown} this session, survive reload ${persisted}  (quota ${quotaMB} MB)`);
}
await scenario("within quota", 100, Array(10).fill(3));
await scenario("quota exceeded after 6", 20, Array(10).fill(3));
await scenario("db unavailable-like: 0 quota", 0, [3, 3]);
// decoded-memory arithmetic
console.log("\nDecoded RGBA size of one picked photo (w*h*4):");
for (const [n, mp] of [["phone 12 MP", 12], ["phone 48 MP", 48], ["200 MP", 200]]) console.log(`  ${n}: ${(mp * 4).toFixed(0)} MB decoded; shared snap() draws it onto a 1080x675 band (${(1080*675/1e6*100/mp).toFixed(1)}% of pixels used)`);
console.log("IDB bytes if all 22 memes get a 12 MP (~3.5 MB) / 48 MP (~9 MB) JPEG:", (22 * 3.5).toFixed(0), "/", (22 * 9).toFixed(0), "MB");

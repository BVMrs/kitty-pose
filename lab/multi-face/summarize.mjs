import { readFileSync } from "node:fs";
const { alone, rows } = JSON.parse(readFileSync(process.argv[2], "utf8"));
console.log("alone:", JSON.stringify(alone));
const by = {};
for (const r of rows) {
  const k = r.L; const o = (by[k] ??= { n: 0, none: 0, user: 0, byst: 0, match: 0, bmatch: 0, two_both: 0 });
  o.n++; if (!r.one) { o.none++; continue; }
  r.one.isUser ? o.user++ : o.byst++;
  if (r.one.win === r.aloneU) o.match++;
  if (r.one.win === r.aloneB && r.aloneB !== r.aloneU) o.bmatch++;
  if (r.two.length === 2) o.two_both++;
}
console.table(by);
console.log("rows (one-face winner vs alone):");
for (const r of rows) console.log(r.u, "|", r.b, r.L, r.side, "->", r.one ? `${r.one.isUser ? "USER" : "BYST"} ${r.one.win}` : "none", `(user alone ${r.aloneU}, byst alone ${r.aloneB})`);

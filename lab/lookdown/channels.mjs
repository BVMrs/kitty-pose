// usage: node lab/lookdown/channels.mjs ROWS.json   -> median eye-direction channels and side-eye count per condition
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const med = (a) => [...a].sort((x, y) => x - y)[a.length >> 1].toFixed(2);
for (const c of [...new Set(rows.map((r) => r.cond))].filter((c) => c.startsWith("V0_") || c.startsWith("M"))) {
  const a = rows.filter((r) => r.cond === c && r.video).map((r) => r.video.b);
  const pair = (x, y) => a.map((b) => (b[x] + b[y]) / 2);
  const A = pair("eyeLookOutLeft", "eyeLookInRight"), B = pair("eyeLookInLeft", "eyeLookOutRight");
  console.log(`${c} n=${a.length}: ` + ["eyeLookOutLeft", "eyeLookInRight", "eyeLookInLeft", "eyeLookOutRight"].map((k) => `${k.slice(7)} ${med(a.map((b) => b[k]))}`).join(" ") +
    ` | pairA ${med(A)} pairB ${med(B)} | gazeSide>.5: ${a.filter((_, i) => Math.max(A[i], B[i]) > 0.5).length}`);
}

// usage: node summarize.mjs rows.json  -> table of detection rate and recall per condition x class
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const conds = [...new Set(rows.map((r) => r.cond))], classes = Object.keys(MAP);
const pct = (a, b) => (b ? (100 * a / b).toFixed(0) : "-");
console.log("cond | " + classes.map((c) => `${c} found/recall-all`).join(" | ") + " | all found");
for (const cd of conds) {
  const cells = classes.map((c) => {
    const rs = rows.filter((r) => r.cond === cd && r.cls === c);
    const found = rs.filter((r) => r.n > 0).length, ok = rs.filter((r) => r.g === MAP[c]).length;
    return `${pct(found, rs.length)}% / .${String(Math.round(100 * ok / rs.length)).padStart(2, "0")}`;
  });
  const rs = rows.filter((r) => r.cond === cd);
  console.log(`${cd} | ${cells.join(" | ")} | ${pct(rs.filter((r) => r.n > 0).length, rs.length)}%`);
}

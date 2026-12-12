// usage: node summarize.mjs rows.json  -> table per confidence setting
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync(process.argv[2]));
const MAP = { like: "thumbsUp", call: "shaka", fist: "fist", one: "pointing", palm: "openPalm", stop: "openPalm" };
const confs = [...new Set(rows.map((r) => r.c))];
const pct = (a, b) => (b ? Math.round((100 * a) / b) + "" : "-").padStart(4);
for (const c of confs) {
  const R = rows.filter((r) => r.c === c && r.cls);
  const t = rows.find((r) => r.c === c && r.timing)?.timing;
  const hand = R.filter((r) => r.cls !== "neg");
  const found = hand.filter((r) => r.n > 0).length;
  console.log(`\nconf ${c}: hand found ${pct(found, hand.length)} % of ${hand.length} hand images; negatives (cat photos) with a "hand" ${R.filter((r) => r.cls === "neg" && r.n > 0).length}/${R.filter((r) => r.cls === "neg").length}; ${(t / 1000).toFixed(0)} s`);
  for (const k of Object.keys(MAP)) {
    const x = R.filter((r) => r.cls === k);
    console.log(`  ${k.padEnd(5)} -> ${MAP[k].padEnd(8)} found ${pct(x.filter((r) => r.n).length, x.length)} %  recall(all) ${pct(x.filter((r) => r.g === MAP[k]).length, x.length)} %`);
  }
  const other = R.filter((r) => ["four", "peace", "rock", "ok", "three"].includes(r.cls));
  console.log(`  distinct classes (should be none): fire ${pct(other.filter((r) => r.g !== "none").length, other.length)} % of ${other.length}`);
  const two = R.filter((r) => r.n >= 2).length; console.log(`  images with 2 hands reported: ${two}`);
}

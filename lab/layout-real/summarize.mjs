// usage: node summarize.mjs out.json
import { readFileSync } from "node:fs";
const o = JSON.parse(readFileSync(process.argv[2], "utf8"));
const pct = (x) => Math.round(x * 100) + "%", yn = (x) => (x ? "yes" : "NO");
console.log(`${o.browser}${o.fix ? " + fix" : ""}`);
console.log("view | viewport | cam | card | Start visible/centre tappable/reachable by scroll | photos cut>5% | worst photo cut | worst drawn cut | caption over photo (mean) | photo height (median) | hint over photo (mean) | shutter visible");
for (const [n, v] of Object.entries(o.views)) {
  const p = v.memes.filter((m) => m.photo), d = v.memes.filter((m) => !m.photo);
  const w = p.reduce((a, m) => (m.cut > a.cut ? m : a)), mean = (k) => pct(p.reduce((a, m) => a + m[k], 0) / p.length);
  console.log([n, `${v.width}x${v.height}`, `${v.camW}x${v.cam}`, v.card, `${pct(v.intro.startVisible)}/${yn(v.intro.startHit)}/${yn(v.intro.reach)}`,
    `${p.filter((m) => m.cut > 0.05).length}/${p.length}`, `${w.id} ${pct(w.cut)}`, pct(Math.max(...d.map((m) => m.cut))), mean("caption"),
    p.map((m) => m.h).sort((a, b) => a - b)[p.length >> 1], mean("hint"), pct(v.shutterVisible)].join(" | "));
}

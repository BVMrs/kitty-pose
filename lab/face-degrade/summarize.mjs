// usage: node summarize.mjs rows.json  -> per-condition table: face found %, per-frame raw winner vs expected meme set
import { readFileSync } from "node:fs";
const rows = JSON.parse(readFileSync(process.argv[2], "utf8"));
const EXP = { anger: ["stare"], fear: ["shocked", "close-stare"], happy: ["smile", "smug"] };
const winner = (r) => { // raw per-frame winner as in chooser (no EMA): best score >= .35 else stare
  let b = "stare", bs = r.sc.stare ?? 0;
  for (const [k, v] of Object.entries(r.sc)) if (v > bs) { b = k; bs = v; }
  return bs < 0.35 ? "stare" : b;
};
const isNeutral = (r) => r.t === 0;
const conds = [...new Set(rows.map((r) => r.cond))];
const pct = (a, n) => (n ? Math.round((100 * a) / n) : "-");
console.log("cond | found% | neutral->stare% | anger peak->stare% | fear peak ok% | happy peak ok% | happy->smile/smug-only miss as");
for (const c of conds) {
  const R = rows.filter((r) => r.cond === c), f = R.filter((r) => r.found);
  const cell = (clip, neutral) => { const S = R.filter((r) => r.clip === clip && isNeutral(r) === neutral); return pct(S.filter((r) => EXP[clip].includes(winner(r)) || (neutral && winner(r) === "stare")).length, S.length); };
  const neu = R.filter(isNeutral);
  const miss = {}; for (const r of R.filter((r) => r.clip === "happy" && !isNeutral(r) && !EXP.happy.includes(winner(r)))) miss[winner(r)] = (miss[winner(r)] || 0) + 1;
  console.log(`${c} | ${pct(f.length, R.length)} | ${pct(neu.filter((r) => winner(r) === "stare").length, neu.length)} | ${cell("anger", false)} | ${cell("fear", false)} | ${cell("happy", false)} | ${JSON.stringify(miss)}`);
}

// Stored-pref fuzz: what does app.js do with whatever sits in localStorage meow:palette / meow:scores?
import { catSVG, PALETTES } from "../../cats.js";
import { MEMES } from "../../memes.js";
const cat = MEMES.find((m) => m.cat).cat;
const keys = Object.keys(PALETTES);
const vals = ["ginger", "blue", "", "Ginger", "toString", "constructor", "__proto__", "hasOwnProperty", "valueOf", 0, 1, null, true, {}, [], ["ginger"], '"><script>'];
const fursOf = (k) => Object.values(PALETTES[keys[0]]).length;
console.log("palettes:", keys.join(","));
for (const v of vals) {
  let svg, err = "";
  try { svg = catSVG(cat, v); } catch (e) { err = e.message; }
  const bad = svg ? (svg.match(/undefined|NaN|\[object|function/g) || []).length : "-";
  const p = PALETTES[v];
  const inList = keys.indexOf(v);          // settings highlight / tap-to-cycle use this
  const next = keys[(inList + 1) % keys.length];
  console.log(JSON.stringify(v).padEnd(18), "lookup:", (p ? (p.fur ? "ok" : "INHERITED(no fur)") : "fallback").padEnd(18), "svg bad tokens:", bad, err && "THROW " + err, "| tap->", next, inList < 0 ? "(no swatch marked on)" : "");
}
// scores: JSON.parse of stored value drives checkbox + showScores truthiness
for (const s of ["true", "false", '"false"', "0", '"0"', "null", "{}", "[]", "garbage"]) {
  let v; try { v = JSON.parse(s); } catch { v = "(parse fail->default false)"; }
  console.log("scores stored", s.padEnd(8), "-> showScores truthy:", typeof v === "string" && v.startsWith("(") ? false : !!v);
}

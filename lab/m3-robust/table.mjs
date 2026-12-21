import fs from "node:fs";
const dir = process.argv[2], P = (x) => (100 * x).toFixed(1);
console.log("sigma | variant | thumbsUp | shaka | fist | point | palm | distinct FT | no_gesture | lf->shaka");
for (const sg of ["0", "0.01", "0.02", "0.04", "0.06"]) for (const v of ["master", "full6"]) {
  const j = JSON.parse(fs.readFileSync(`${dir}/${v}.${sg}.json`))[0], g = j.gestures, pc = j.perClass;
  console.log(sg, "|", v, "|", [g.thumbsUp.recall, g.shaka.recall, g.fist.recall, g.pointing.recall, pc.palm.counts.openPalm / pc.palm.n].map(P).join(" | "), "|", P(j.falseTrigger.triggered / j.falseTrigger.n), "|", P(j.noGesture.rate), "|", P((pc.little_finger?.counts.shaka || 0) / (pc.little_finger?.n || 1)));
}

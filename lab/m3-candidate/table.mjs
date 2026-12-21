import fs from "node:fs";
const dir = process.argv[2], vs = ["master", "shaka2", "shaka2_tp6", "shaka2_tp8", "full6", "full8"];
const P = (x) => (100 * x).toFixed(1);
for (const s of ["test", "val"]) {
  console.log(`\n## ${s} (real handFeatures, patched copy; aspect .75; recall % | false-trigger % | shaka fires on little_finger, rock, peace | fist->thumbsUp)`);
  console.log("variant      | thumbsUp | shaka | fist | point | palm | stop | distinct FT | no_gesture | lf->shaka | like->fist-ish");
  for (const v of vs) {
    const j = JSON.parse(fs.readFileSync(`${dir}/${v}.${s}.json`))[0], g = j.gestures, pc = j.perClass;
    const palm = pc.palm.rate, stop = pc.stop.rate;
    console.log(v.padEnd(12), "|", [g.thumbsUp.recall, g.shaka.recall, g.fist.recall, g.pointing.recall].map(P).join(" | "), "|", P(pc.palm.counts.openPalm / pc.palm.n), "|", P((pc.stop.counts.openPalm || 0) / pc.stop.n), "|", P(j.falseTrigger.triggered / j.falseTrigger.n), "|", P(j.noGesture.rate), "|", P((j.none.little_finger.counts.shaka || 0) / j.none.little_finger.n), "|", P((pc.like.counts.thumbsUp || 0) / pc.like.n));
  }
}

// Share of labelled mapped-class hands with NO landmarks (HaGRID's own MediaPipe pass found nothing) by bbox height.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir } from "node:os";
const dir = process.argv[2] || join(homedir(), ".cache/agent-data/kitty-pose/hagrid-v2/annotations/test");
const edges = [0, .1, .15, .2, .3, .5, 1], tot = edges.map(() => 0), miss = edges.map(() => 0);
for (const cls of ["like", "call", "fist", "one", "palm", "stop"]) {
  const j = JSON.parse(readFileSync(join(dir, cls + ".json"), "utf8"));
  for (const id in j) (j[id].labels || []).forEach((l, i) => {
    if (l !== cls) return; const bb = j[id].bboxes[i]; if (!bb) return;
    const b = edges.findIndex((e, k) => bb[3] >= e && bb[3] < edges[k + 1]); if (b < 0) return;
    tot[b]++; const h = (j[id].hand_landmarks || [])[i]; if (!Array.isArray(h) || h.length !== 21) miss[b]++;
  });
}
edges.slice(0, -1).forEach((e, b) => console.log(`bbox h ${e}-${edges[b + 1]}: n=${tot[b]} no-landmarks ${(100 * miss[b] / Math.max(1, tot[b])).toFixed(1)}%`));

// noisy.mjs <srcDir> <dstDir> <sigmaFrac> : copy HaGRID annotations with Gaussian noise on every landmark,
// sigma = frac * hand size |h0-h9| (normalised-y units; x scaled by .75 so the noise is isotropic in pixels at 3:4). Seeded.
import fs from "node:fs";
const [src, dst, sg] = [process.argv[2], process.argv[3], +process.argv[4]];
fs.mkdirSync(dst, { recursive: true });
let seed = 20261221; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
for (const fn of fs.readdirSync(src).filter((f) => f.endsWith(".json")).sort()) {
  const j = JSON.parse(fs.readFileSync(`${src}/${fn}`));
  if (sg > 0) for (const k in j) {
    j[k].hand_landmarks = (j[k].hand_landmarks || []).map((h) => {
      if (!h || h.length !== 21) return h;
      const s = Math.hypot((h[0][0] - h[9][0]) * 0.75, h[0][1] - h[9][1]) * sg;
      return h.map(([x, y]) => [x + gauss() * s * 0.75, y + gauss() * s]);
    });
  }
  fs.writeFileSync(`${dst}/${fn}`, JSON.stringify(j));
}

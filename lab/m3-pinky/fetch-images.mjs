// Range-fetch N evenly spaced full-size HaGRID v2 images per class from the official per-class zips (Sber host).
// usage: node fetch-images.mjs OUTDIR N class...
import { mkdirSync, writeFileSync } from "node:fs";
import { openZip } from "./zipls64.mjs";
const [out, N, ...cls] = process.argv.slice(2);
const B = "https://rndml-team-cv.obs.ru-moscow-1.hc.sbercloud.ru/datasets/hagrid_v2/hagrid_v2_zip";
for (const c of cls) {
  const z = await openZip(`${B}/${c}.zip`);
  const fs = z.files.filter((f) => /\.jpe?g$/i.test(f.name)).sort((a, b) => a.name < b.name ? -1 : 1); // uuid names = random order
  const step = fs.length / +N;
  mkdirSync(`${out}/${c}`, { recursive: true });
  for (let i = 0; i < +N; i++) writeFileSync(`${out}/${c}/${String(i).padStart(3, "0")}.jpg`, await z.extract(fs[Math.floor(i * step)]));
  console.log(c, fs.length, "->", N);
}

// Range-fetch candidate base images from the cj-mills HaGRID v1 384p sample (CC BY-SA 4.0). usage: node fetch-images.mjs OUTDIR
import { mkdirSync, writeFileSync } from "node:fs";
import { openZip } from "./zipls.mjs";
const out = process.argv[2];
const z = await openZip("https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p/resolve/main/hagrid-sample-30k-384p.zip");
mkdirSync(out, { recursive: true });
let n = 0;
for (const c of ["palm", "one", "like"]) {
  const fs = z.files.filter((f) => f.name.includes(`/train_val_${c}/`) && /\.jpe?g$/i.test(f.name)).sort((a, b) => (a.name < b.name ? -1 : 1));
  for (let i = 0; i < 12; i++) writeFileSync(`${out}/${String(n++).padStart(3, "0")}.jpg`, await z.extract(fs[Math.floor((i * fs.length) / 12)]));
}
console.log(n, "images");

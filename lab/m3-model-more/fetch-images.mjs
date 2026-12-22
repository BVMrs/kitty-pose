// Range-fetch N evenly spaced images per class from the cj-mills HaGRID 384p sample (CC BY-SA 4.0, HaGRID v1 images).
// usage: node fetch-images.mjs OUTDIR [N]
import { mkdirSync, writeFileSync } from "node:fs";
import { openZip } from "../dup-real/zipls.mjs";
const [out, N = "60"] = process.argv.slice(2);
const CLASSES = ["dislike","mute","two_up","two_up_inverted","peace_inverted","stop_inverted","three2"];
const z = await openZip("https://huggingface.co/datasets/cj-mills/hagrid-sample-30k-384p/resolve/main/hagrid-sample-30k-384p.zip");
for (const c of CLASSES) {
  const fs = z.files.filter((f) => f.name.includes(`/train_val_${c}/`) && /\.jpe?g$/i.test(f.name)).sort((a, b) => a.name < b.name ? -1 : 1);
  const step = fs.length / +N;
  mkdirSync(`${out}/${c}`, { recursive: true });
  for (let i = 0; i < +N; i++) { const f = fs[Math.floor(i * step)]; writeFileSync(`${out}/${c}/${String(i).padStart(3, "0")}.jpg`, await z.extract(f)); }
  console.log(c, fs.length, "->", N);
}

// List a remote zip via HTTP Range (central directory only) and extract chosen members (stored/deflate).
import { inflateRawSync } from "node:zlib";
export async function openZip(url) {
  const head = await fetch(url, { headers: { Range: "bytes=0-0" } });
  const total = +head.headers.get("content-range").split("/")[1];
  const get = async (a, b) => Buffer.from(await (await fetch(url, { headers: { Range: `bytes=${a}-${b}` } })).arrayBuffer());
  const tail = await get(total - 70000, total - 1);
  let e = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
  let n = tail.readUInt16LE(e + 10), size = tail.readUInt32LE(e + 12), off = tail.readUInt32LE(e + 16);
  if (off === 0xffffffff) { // zip64
    const z = tail.lastIndexOf(Buffer.from([0x50, 0x4b, 6, 6]));
    n = Number(tail.readBigUInt64LE(z + 32)); size = Number(tail.readBigUInt64LE(z + 40)); off = Number(tail.readBigUInt64LE(z + 48));
  }
  const cd = await get(off, off + size - 1);
  const files = []; let p = 0;
  while (p < cd.length && cd.readUInt32LE(p) === 0x02014b50) {
    const nl = cd.readUInt16LE(p + 28), xl = cd.readUInt16LE(p + 30), cl = cd.readUInt16LE(p + 32);
    let usize = cd.readUInt32LE(p + 24), csize = cd.readUInt32LE(p + 20), lho = cd.readUInt32LE(p + 42);
    let q = p + 46 + nl; const qe = q + xl;
    while (q + 4 <= qe) { const id = cd.readUInt16LE(q), sz = cd.readUInt16LE(q + 2);
      if (id === 1) { let r = q + 4; if (usize === 0xffffffff) { usize = Number(cd.readBigUInt64LE(r)); r += 8; } if (csize === 0xffffffff) { csize = Number(cd.readBigUInt64LE(r)); r += 8; } if (lho === 0xffffffff) { lho = Number(cd.readBigUInt64LE(r)); } }
      q += 4 + sz; }
    files.push({ name: cd.toString("utf8", p + 46, p + 46 + nl), method: cd.readUInt16LE(p + 10), csize, lho });
    p += 46 + nl + xl + cl;
  }
  const extract = async (f) => {
    const h = await get(f.lho, f.lho + 29);
    const start = f.lho + 30 + h.readUInt16LE(26) + h.readUInt16LE(28);
    const raw = await get(start, start + f.csize - 1);
    return f.method === 0 ? raw : inflateRawSync(raw);
  };
  return { files, extract, total };
}

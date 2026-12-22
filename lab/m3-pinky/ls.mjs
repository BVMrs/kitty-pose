import { openZip } from "./zipls64.mjs";
const z = await openZip(process.argv[2]);
console.log(z.files.length, z.total);
console.log(z.files.slice(0,3), z.files.filter(f=>f.lho===0xffffffff||f.csize===0xffffffff).length);

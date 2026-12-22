// Writes the integrated variant of app.js to the path given.
import fs from "node:fs";
import { integrated } from "./patches.mjs";
fs.writeFileSync(process.argv[2], integrated(fs.readFileSync(new URL("../../app.js", import.meta.url), "utf8")));

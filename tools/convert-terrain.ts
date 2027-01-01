import { mkdirSync, writeFileSync } from "node:fs";
import { TERRAIN } from "../src/world/map-file.ts";
import { toHeights } from "./heights.ts";
import { readSheets } from "./sheets.ts";

// `npm run terrain`: turns the DGT ground heights of task H2 into the small file that the game loads.

const heights = toHeights(readSheets("MDT"), TERRAIN);

// The smallest byte comes first on every computer.
const file = new DataView(new ArrayBuffer(heights.length * 2));
heights.forEach((height, i) => file.setUint16(i * 2, height, true));
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/terrain.bin", file);

const metres = (centimetres: number) => (centimetres / 100).toFixed(2);
console.log(`${heights.length} heights, from ${metres(Math.min(...heights))} to ${metres(Math.max(...heights))} m.`);

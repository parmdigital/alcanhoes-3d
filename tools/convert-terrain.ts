import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { TERRAIN } from "../src/world/map-file.ts";
import { readGeoTiff } from "./geotiff.ts";
import { toHeights } from "./heights.ts";

// `npm run terrain`: turns the DGT ground heights of task H2 into the small file that the game loads.

const sheets = ["154259", "154260"].map((sheet) => {
  const path = `data/raw/MDT-50cm-${sheet}-06-2024_v01.tif`;
  if (!existsSync(path)) throw new Error(`${path} is missing. See task H2 in docs/en/02_PLAN.md`);
  return readGeoTiff(readFileSync(path));
});
const heights = toHeights(sheets, TERRAIN);

// The smallest byte comes first on every computer.
const file = new DataView(new ArrayBuffer(heights.length * 2));
heights.forEach((height, i) => file.setUint16(i * 2, height, true));
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/terrain.bin", file);

const metres = (centimetres: number) => (centimetres / 100).toFixed(2);
console.log(`${heights.length} heights, from ${metres(Math.min(...heights))} to ${metres(Math.max(...heights))} m.`);

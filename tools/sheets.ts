import { existsSync, readFileSync } from "node:fs";
import { type Raster, readGeoTiff } from "./geotiff.ts";

/** The DGT files of task H2: MDT is the ground, and MDS is whatever is highest. */
export function readSheets(kind: "MDT" | "MDS"): Raster[] {
  return ["154259", "154260"].map((sheet) => {
    const path = `data/raw/${kind}-50cm-${sheet}-06-2024_v01.tif`;
    if (!existsSync(path)) throw new Error(`${path} is missing. See task H2 in docs/en/02_PLAN.md`);
    return readGeoTiff(readFileSync(path));
  });
}

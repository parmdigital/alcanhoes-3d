import { gameToGrid } from "../src/contracts/origin.ts";
import type { TerrainGrid } from "../src/world/map-file";
import type { Raster } from "./geotiff";

/** The height in centimetres at every point of the grid, from map sheets that lie side by side. */
export function toHeights(sheets: readonly Raster[], grid: TerrainGrid): Uint16Array {
  const heights = new Uint16Array(grid.columns * grid.rows);
  for (let row = 0; row < grid.rows; row++) {
    for (let column = 0; column < grid.columns; column++) {
      const x = grid.x + column * grid.spacing;
      const z = grid.z + row * grid.spacing;
      const metres = heightOn(sheets, x, z);
      if (!(metres >= 0 && metres < 655)) throw new Error(`No usable height at x ${x}, z ${z}`);
      heights[row * grid.columns + column] = Math.round(metres * 100);
    }
  }
  return heights;
}

/** The points of the grid are where four pixels meet, so the height is their average. */
function heightOn(sheets: readonly Raster[], x: number, z: number): number {
  const { easting, northing } = gameToGrid(x, z);
  let sum = 0;
  for (const east of [-0.25, 0.25]) {
    for (const north of [-0.25, 0.25]) sum += pixelAt(sheets, easting + east, northing + north);
  }
  return sum / 4;
}

/** Looks up the one pixel at a place in the game. NaN outside the sheets. */
export function pixelIn(sheets: readonly Raster[]): (x: number, z: number) => number {
  return (x, z) => {
    const { easting, northing } = gameToGrid(x, z);
    return pixelAt(sheets, easting, northing);
  };
}

function pixelAt(sheets: readonly Raster[], easting: number, northing: number): number {
  for (const { west, north, pixelSize, columns, rows, values } of sheets) {
    const column = Math.floor((easting - west) / pixelSize);
    const row = Math.floor((north - northing) / pixelSize);
    if (column >= 0 && column < columns && row >= 0 && row < rows) return values[row * columns + column]!;
  }
  return NaN;
}

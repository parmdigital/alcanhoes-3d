import type { Point } from "./world";

/**
 * Centre of the village, in metres of the DGT grid (ETRS89 / PT-TM06, EPSG:3763).
 * It is 39.2958 N, 8.6583 W, rounded to the metre. Never change it: all map data depends on it.
 */
export const ORIGIN = { easting: -45306, northing: -41221 } as const;

/** DGT grid to game. North is up on the map but is negative z in the game. */
export function gridToGame(easting: number, northing: number): Point {
  return { x: easting - ORIGIN.easting, z: ORIGIN.northing - northing };
}

export function gameToGrid(x: number, z: number): { easting: number; northing: number } {
  return { easting: ORIGIN.easting + x, northing: ORIGIN.northing - z };
}

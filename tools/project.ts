import { gridToGame } from "../src/contracts/origin.ts";
import type { Point } from "../src/contracts/world";

const DEGREE = Math.PI / 180;

// The Portuguese grid PT-TM06/ETRS89 (EPSG:3763): a transverse Mercator projection on GRS80.
const CENTRE_LATITUDE = 39.66825833333333 * DEGREE;
const CENTRE_LONGITUDE = -8.133108333333334 * DEGREE;
const A = 6378137;
const FLATTENING = 1 / 298.257222101;
const E2 = FLATTENING * (2 - FLATTENING);

/** From GPS coordinates in degrees to metres in the game, rounded to 1 cm. */
export function toGame(longitude: number, latitude: number): Point {
  // Anything outside Portugal is a mistake, often latitude and longitude the wrong way around.
  if (!(longitude > -10 && longitude < -6 && latitude > 36 && latitude < 43)) {
    throw new Error(`Not a place in Portugal: longitude ${longitude}, latitude ${latitude}`);
  }
  const lat = latitude * DEGREE;
  const sin = Math.sin(lat);
  const cos = Math.cos(lat);

  // Snyder, Map Projections: A Working Manual (USGS, 1987), formulas 8-9, 8-10 and 3-21.
  const n = A / Math.sqrt(1 - E2 * sin * sin);
  const t = (sin / cos) ** 2;
  const c = (E2 / (1 - E2)) * cos * cos;
  const a = (longitude * DEGREE - CENTRE_LONGITUDE) * cos;
  const easting = n * (a + ((1 - t + c) * a ** 3) / 6 + ((5 - 18 * t + t * t + 72 * c) * a ** 5) / 120);
  const northing =
    meridian(lat) -
    meridian(CENTRE_LATITUDE) +
    n * (sin / cos) * (a ** 2 / 2 + ((5 - t + 9 * c + 4 * c * c) * a ** 4) / 24);

  const { x, z } = gridToGame(easting, northing);
  return { x: roundToCm(x), z: roundToCm(z) };
}

export function roundToCm(metres: number): number {
  // Adding 0 turns -0 into 0.
  return Math.round(metres * 100) / 100 + 0;
}

/** Distance along the surface from the equator. */
function meridian(lat: number): number {
  const e4 = E2 * E2;
  const e6 = e4 * E2;
  return (
    A *
    ((1 - E2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * lat -
      ((3 * E2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * lat) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * lat) -
      ((35 * e6) / 3072) * Math.sin(6 * lat))
  );
}

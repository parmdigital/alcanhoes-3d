import type { Point } from "../contracts/world";
import type { RoofData } from "./map-file";

/** How far a place is down the slope: 0 on the line through `at`, negative on its other side. */
export function fallAt({ at, fall }: RoofData, { x, z }: Point): number {
  return (x - at[0]) * fall[0] + (z - at[1]) * fall[1];
}

/** The altitude of the roof over a place. */
export function roofHeight(roof: RoofData, place: Point): number {
  const fall = fallAt(roof, place);
  return roof.altitude - (roof.kind === "gable" ? Math.abs(fall) : fall);
}

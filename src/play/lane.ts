import type { Point, Road } from "../contracts/world";
import { keepRight } from "./side";

/** The vehicle stays at least this far inside the edge of the road. */
const EDGE_METRES = 0.2;
/** A route starts and ends at calculated places, so allow for rounding. */
const ON_ROAD_METRES = 0.01;

/**
 * A route from routes.ts, moved to the right as far as fits each of its roads. Where a road is too
 * narrow for that, the vehicle drives in the middle.
 */
export function keepInLane(
  route: readonly Point[],
  roads: readonly Road[],
  vehicleWidth: number,
): Point[] {
  const distances = route.slice(1).map((to, i) => {
    const width = widthOf(route[i]!, to, roads);
    return Math.max(0, Math.min(width / 4, (width - vehicleWidth) / 2 - EDGE_METRES));
  });
  return keepRight(route, distances);
}

/** The width of the road that this piece of a route is on, or 0. The narrowest, if it is on several. */
export function widthOf(from: Point, to: Point, roads: readonly Road[]): number {
  let narrowest = Infinity;
  for (const { width, points } of roads) {
    if (width >= narrowest) continue;
    const on = points.some((b, i) => {
      const a = points[i - 1];
      return a && isOn(from, a, b) && isOn(to, a, b);
    });
    if (on) narrowest = width;
  }
  return narrowest === Infinity ? 0 : narrowest;
}

function isOn(place: Point, a: Point, b: Point): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const along = ((place.x - a.x) * dx + (place.z - a.z) * dz) / (dx * dx + dz * dz || 1);
  const t = Math.min(Math.max(along, 0), 1);
  return Math.hypot(place.x - a.x - t * dx, place.z - a.z - t * dz) <= ON_ROAD_METRES;
}

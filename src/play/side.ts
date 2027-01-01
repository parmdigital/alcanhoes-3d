import type { Point } from "../contracts/world";

/** Points closer than this count as the same one: a hair says nothing about the direction. */
const SAME_METRES = 0.01;

/**
 * The same route, this many metres to the right of the direction of travel. Traffic in Portugal
 * keeps to the right. It does not know how wide the road is, or where the walls are.
 */
export function keepRight(route: readonly Point[], metres: number): Point[] {
  const points = withoutRepeats(route);
  if (metres === 0 || points.length < 2) return route.map(({ x, z }) => ({ x, z }));

  const sides = points.slice(1).map((to, i) => rightOf(points[i]!, to));
  return points.flatMap((point, i) => {
    const before = sides[i - 1] ?? sides[i]!;
    const after = sides[i] ?? before;
    return corner(before, after).map((side) => ({
      x: point.x + side.x * metres,
      z: point.z + side.z * metres,
    }));
  });
}

/** One metre to the right of the direction from one point to the other. */
function rightOf(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  return { x: -dz / length, z: dx / length }; // z is south, so right of north is east
}

/** Where the route goes around a corner, for a distance of one metre. */
function corner(before: Point, after: Point): Point[] {
  // 2 on a straight road, 0 for a turn right back.
  const open = 1 + before.x * after.x + before.z * after.z;
  // The lines meet further away in a sharper corner: at 2 m for a turn of 120 degrees. In a sharper
  // one, go across the road instead, from the right of one part to the right of the other.
  if (open < 0.5) return [before, after];
  return [{ x: (before.x + after.x) / open, z: (before.z + after.z) / open }];
}

/** The first and the last point always stay, unless they are all the same. */
function withoutRepeats(route: readonly Point[]): Point[] {
  const points: Point[] = [];
  for (const point of route) {
    const before = points.at(-1);
    if (!before || distance(before, point) >= SAME_METRES) points.push(point);
  }
  const last = route.at(-1);
  if (!last) return points;
  while (points.length > 1 && distance(points.at(-1)!, last) < SAME_METRES) points.pop();
  if (distance(points.at(-1)!, last) > 0) points.push(last);
  return points;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

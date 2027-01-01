import type { Point, Road } from "../contracts/world";

const MAX_METRES_FROM_EDGE = 3;
/** Another street must be this much nearer before the name changes. */
const METRES_NEARER = 1;

export interface StreetNames {
  /** Call with the place of the player. Returns the name exactly as it is in the data. */
  at(place: Point): string | undefined;
}

/** Remembers the current street, so that its name does not flicker at a junction. */
export function createStreetNames(roads: readonly Road[]): StreetNames {
  // The map often cuts one street into several roads with the same name.
  const streets = new Map<string, Road[]>();
  for (const road of roads) {
    if (!road.name) continue;
    const parts = streets.get(road.name);
    if (parts) parts.push(road);
    else streets.set(road.name, [road]);
  }

  let current: string | undefined;
  return {
    at(place) {
      let nearest: string | undefined;
      let nearestEdge = Infinity;
      let currentEdge = Infinity;
      for (const [name, parts] of streets) {
        const edge = Math.min(...parts.map((road) => metresFromEdge(place, road)));
        if (name === current) currentEdge = edge;
        if (edge < nearestEdge) {
          nearest = name;
          nearestEdge = edge;
        }
      }

      // Anywhere on the road counts as zero. Otherwise, crossing a wider street would change the
      // name for a moment, because there its edge is further behind the player.
      const currentOutside = Math.max(0, currentEdge);
      const nearestOutside = Math.max(0, nearestEdge);
      const left = currentOutside > MAX_METRES_FROM_EDGE;
      if (left || currentOutside - nearestOutside >= METRES_NEARER) {
        current = nearestOutside <= MAX_METRES_FROM_EDGE ? nearest : undefined;
      }
      return current;
    },
  };
}

/** Negative on the road itself. */
function metresFromEdge(place: Point, { points, width }: Road): number {
  let metres = Infinity;
  for (const [i, end] of points.entries()) {
    metres = Math.min(metres, metresFromLine(place, points[i - 1] ?? end, end));
  }
  return metres - width / 2;
}

function metresFromLine(place: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  // How far along the line the nearest place is, from 0 at one end to 1 at the other.
  const along =
    lengthSquared === 0 ? 0 : ((place.x - a.x) * dx + (place.z - a.z) * dz) / lengthSquared;
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(place.x - a.x - t * dx, place.z - a.z - t * dz);
}

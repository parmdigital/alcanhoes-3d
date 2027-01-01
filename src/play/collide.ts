import type { Collider, Point } from "../contracts/world";

/** An upright round body, such as a person. */
export interface Body {
  readonly radius: number;
  readonly height: number;
}

// Pushing out of one wall can push into the next one, for example in a corner.
const MAX_PASSES = 4;
const TOLERANCE = 0.001;

/**
 * Moves a body from `from` towards `to` and keeps it out of the buildings.
 * It slides along walls. If there is no room for it, it stays at `from`.
 */
export function moveAround(
  from: Point,
  to: Point,
  feet: number,
  body: Body,
  colliders: readonly Collider[],
): Point {
  const solid = colliders.filter((c) => overlapsInHeight(c, feet, body));
  let place = to;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let moved = false;
    for (const collider of solid) {
      const pushed = pushOut(place, body.radius, collider.footprint);
      if (pushed) {
        place = pushed;
        moved = true;
      }
    }
    if (!moved) return place;
  }
  return from;
}

/** True if a body whose lowest point is at `feet` touches no building. */
export function isFree(
  p: Point,
  feet: number,
  body: Body,
  colliders: readonly Collider[],
): boolean {
  return !colliders.some(
    (c) => overlapsInHeight(c, feet, body) && pushOut(p, body.radius, c.footprint) !== undefined,
  );
}

function overlapsInHeight(collider: Collider, feet: number, body: Body): boolean {
  return feet < collider.top && feet + body.height > collider.bottom;
}

/** The nearest free place outside the outline, or undefined if `p` is already free. */
function pushOut(p: Point, radius: number, outline: readonly Point[]): Point | undefined {
  let inside = false;
  let nearest: Point | undefined;
  let distance = Infinity;
  let a = outline.at(-1);
  for (const b of outline) {
    if (a) {
      // A line from p to the east crosses the outline an odd number of times if p is inside.
      if (a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) {
        inside = !inside;
      }
      const candidate = nearestOnWall(p, a, b);
      const d = Math.hypot(p.x - candidate.x, p.z - candidate.z);
      if (d < distance) {
        distance = d;
        nearest = candidate;
      }
    }
    a = b;
  }
  if (!nearest || (!inside && distance >= radius - TOLERANCE)) return undefined;
  // Exactly on the wall there is no direction to push in. The caller then stays where it was.
  if (distance === 0) return p;

  const scale = (inside ? -radius : radius) / distance;
  return {
    x: nearest.x + (p.x - nearest.x) * scale,
    z: nearest.z + (p.z - nearest.z) * scale,
  };
}

function nearestOnWall(p: Point, a: Point, b: Point): Point {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  if (lengthSquared === 0) return a;
  const t = ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSquared;
  const clamped = Math.min(1, Math.max(0, t));
  return { x: a.x + clamped * dx, z: a.z + clamped * dz };
}

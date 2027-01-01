import type { Bounds, Collider, Point, Road } from "../contracts/world";
import { createNearby } from "./car-body";
import { isFree } from "./collide";
import { keepRight } from "./side";
import { PERSON } from "./walk";

/** As the roads are drawn in src/world/roads.ts: wide ones have calçada at both sides of the asphalt. */
const WIDE_STREET = 5;
const CALCADA_METRES = 0.6;
/** Kept free inside the edge of the village. */
const TO_EDGE = 6;
const SHORTEST = 15;
const STEP_METRES = 0.25;

/**
 * Lines along the middle of the calçada, where a person can walk from one end to the other and back.
 * Each one is free of houses, walls, trees and the asphalt of other roads.
 */
export function pavementLines(
  roads: readonly Road[],
  colliders: readonly Collider[],
  bounds: Bounds,
): Point[][] {
  const wide = roads.filter(hasCalcada);
  // It looks around a whole car, which is more than a person needs.
  const nearby = createNearby(colliders);
  const canWalk = (p: Point): boolean =>
    isWellInside(p, bounds) &&
    wide.some((road) => metresInside(road, p) >= 0) &&
    !roads.some((road) => isOnAsphalt(road, p)) &&
    // From its own lowest point up, every collider is in the way, however steep the street is.
    nearby(p).every((collider) => isFree(p, collider.bottom, PERSON, [collider]));

  return wide.flatMap(({ points, width }) =>
    [points, [...points].reverse()].flatMap((line) =>
      walkableParts(keepRight(line, (width - CALCADA_METRES) / 2), canWalk),
    ),
  );
}

function hasCalcada({ surface, width }: Road): boolean {
  return surface === "road" && width >= WIDE_STREET;
}

function isOnAsphalt(road: Road, p: Point): boolean {
  return road.surface === "road" && metresInside(road, p) >= (hasCalcada(road) ? CALCADA_METRES : 0);
}

/** Cuts the line where nobody can walk, and leaves out what is too short. */
function walkableParts(line: readonly Point[], canWalk: (p: Point) => boolean): Point[][] {
  const parts: Point[][] = [];
  let part: Point[] = [];
  let metres = 0;
  let last: Point | undefined;
  const finish = (): void => {
    if (last && part.at(-1) !== last) part.push(last);
    if (metres >= SHORTEST) parts.push(part);
    part = [];
    metres = 0;
    last = undefined;
  };

  for (const { point, isCorner } of everyStep(line)) {
    if (!canWalk(point)) {
      finish();
      continue;
    }
    if (last) metres += distance(last, point);
    if (!last || isCorner) part.push(point);
    last = point;
  }
  finish();
  return parts;
}

/** All the points of the line, with others between them so that none is far from the next. */
function everyStep(line: readonly Point[]): { point: Point; isCorner: boolean }[] {
  return line.flatMap((point, i) => {
    const before = line[i - 1];
    if (!before) return [{ point, isCorner: true }];
    const steps = Math.max(1, Math.ceil(distance(before, point) / STEP_METRES));
    return Array.from({ length: steps }, (_, step) => {
      const t = (step + 1) / steps;
      const isCorner = step === steps - 1;
      if (isCorner) return { point, isCorner };
      const x = before.x + (point.x - before.x) * t;
      const z = before.z + (point.z - before.z) * t;
      return { point: { x, z }, isCorner };
    });
  });
}

function isWellInside({ x, z }: Point, { minX, maxX, minZ, maxZ }: Bounds): boolean {
  return Math.min(x - minX, maxX - x, z - minZ, maxZ - z) >= TO_EDGE;
}

/** Metres from the edge of the road, towards its middle. Negative outside it. */
function metresInside({ points, width }: Road, p: Point): number {
  let squared = Infinity; // comparing squares is much faster than calling hypot for every piece
  let a = points[0]!;
  for (const b of points) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const along = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1);
    const t = Math.min(1, Math.max(0, along));
    squared = Math.min(squared, (p.x - a.x - t * dx) ** 2 + (p.z - a.z - t * dz) ** 2);
    a = b;
  }
  return width / 2 - Math.sqrt(squared);
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

import type { Collider, Point, Road } from "../contracts/world";
import { distanceToSegment } from "./roads";

/** A straight piece of wall. Seen from outside, it goes from `start` on the right to `end` on the left. */
export interface Wall {
  readonly start: Point;
  readonly end: Point;
  readonly length: number;
  /** One metre straight out of the wall. */
  readonly out: Point;
}

/** A house with a deeper front garden is not on the street. */
const STREET_METRES = 6;
const SQUARE_METRES = 8;

/** The corners in the order that makes walls face outwards. */
export function facingOut(footprint: readonly Point[]): readonly Point[] {
  const twiceTheArea = footprint.reduce((sum, a, i) => {
    const b = footprint[(i + 1) % footprint.length]!;
    return sum + a.x * b.z - b.x * a.z;
  }, 0);
  return twiceTheArea > 0 ? footprint : [...footprint].reverse();
}

export function wallsOf(footprint: readonly Point[]): Wall[] {
  const corners = facingOut(footprint);
  return corners.flatMap((start, i) => {
    const end = corners[(i + 1) % corners.length]!;
    const length = Math.hypot(end.x - start.x, end.z - start.z);
    if (length < 0.01) return [];
    const out = { x: (end.z - start.z) / length, z: (start.x - end.x) / length };
    return [{ start, end, length, out }];
  });
}

/** A place on a wall, `along` metres from its start and `out` metres in front of it. */
export function placeOn({ start, end, length, out: normal }: Wall, along: number, out = 0): Point {
  const t = along / length;
  return {
    x: start.x + (end.x - start.x) * t + normal.x * out,
    z: start.z + (end.z - start.z) * t + normal.z * out,
  };
}

/** Is the wall on a street at this place, with no building in between? */
export function facesStreet(wall: Wall, along: number, { isBuilt, isRoad }: Finder): boolean {
  for (let out = 0.25; out <= STREET_METRES; out += 0.25) {
    const p = placeOn(wall, along, out);
    if (isBuilt(p)) return false;
    if (isRoad(p)) return true;
  }
  return false;
}

export interface Finder {
  isBuilt(p: Point): boolean;
  isRoad(p: Point): boolean;
  /** The numbers of the buildings whose boxes are less than `metres` from the box of this one. */
  buildingsNear(index: number, metres: number): number[];
}

interface Box {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/**
 * Answers the same questions about thousands of places. Everything is first sorted into squares, so
 * that only what is close has to be looked at.
 */
export function createFinder(colliders: readonly Collider[], roads: readonly Road[]): Finder {
  const boxes = colliders.map(({ footprint }) => boxAround(footprint));
  const built = sortIntoSquares(colliders.map(({ footprint }, i) => [boxes[i]!, footprint]));
  const pieces = roads.flatMap(({ points, width }) =>
    points.slice(1).map((end, i) => ({ start: points[i]!, end, half: width / 2 })),
  );
  const paved = sortIntoSquares(
    pieces.map((piece) => [boxAround([piece.start, piece.end], piece.half), piece]),
  );
  return {
    isBuilt: (p) => built(p).some((footprint) => isInside(p, footprint)),
    isRoad: (p) => paved(p).some(({ start, end, half }) => distanceToSegment(p, start, end) <= half),
    buildingsNear(index, metres) {
      const a = boxes[index]!;
      return boxes.flatMap((b, i) => {
        const gap = Math.max(a.minX - b.maxX, b.minX - a.maxX, a.minZ - b.maxZ, b.minZ - a.maxZ);
        return i !== index && gap < metres ? [i] : [];
      });
    },
  };
}

function boxAround(points: readonly Point[], margin = 0): Box {
  const xs = points.map((p) => p.x);
  const zs = points.map((p) => p.z);
  return {
    minX: Math.min(...xs) - margin,
    maxX: Math.max(...xs) + margin,
    minZ: Math.min(...zs) - margin,
    maxZ: Math.max(...zs) + margin,
  };
}

/** Returns a function that gives the things whose box touches the square of a place. */
function sortIntoSquares<T>(things: readonly (readonly [Box, T])[]): (p: Point) => readonly T[] {
  const square = (metres: number): number => Math.floor(metres / SQUARE_METRES);
  const key = (x: number, z: number): number => x * 10000 + z;
  const squares = new Map<number, T[]>();
  for (const [box, thing] of things) {
    for (let x = square(box.minX); x <= square(box.maxX); x++) {
      for (let z = square(box.minZ); z <= square(box.maxZ); z++) {
        const list = squares.get(key(x, z));
        if (list) list.push(thing);
        else squares.set(key(x, z), [thing]);
      }
    }
  }
  return ({ x, z }) => squares.get(key(square(x), square(z))) ?? [];
}

/** Counts how often a line to the east crosses the outline. Inside, that is an odd number. */
export function isInside(p: Point, outline: readonly Point[]): boolean {
  let inside = false;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    if (a.z > p.z === b.z > p.z) return;
    if (p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) inside = !inside;
  });
  return inside;
}

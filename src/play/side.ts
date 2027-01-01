import type { Point } from "../contracts/world";

/** Points closer than this count as the same one: a hair says nothing about the direction. */
const SAME_METRES = 0.01;

/** Metres to the side for each metre ahead, where the distance changes. */
const SIDEWAYS = 0.2;

/**
 * The same route, this many metres to the right of the direction of travel. Traffic in Portugal
 * keeps to the right. It does not know how wide the road is, or where the walls are.
 *
 * The distance can also be a list, with one for each piece between two points, from 0 up. Then the
 * route moves across gradually, and it does so beside the piece with the larger distance, so that
 * it is never further to the side than the piece allows.
 */
export function keepRight(route: readonly Point[], metres: number | readonly number[]): Point[] {
  if (typeof metres !== "number" && metres.length !== Math.max(0, route.length - 1)) {
    throw new RangeError("A route needs one distance for each piece");
  }
  const kept = withoutRepeats(route);
  const same = typeof metres === "number" ? metres === 0 : metres.every((one) => one === 0);
  if (same || kept.length < 2) return route.map(({ x, z }) => ({ x, z }));

  const pieces = kept.slice(1).map((end, i): Piece => {
    const start = kept[i]!;
    const from = route[start]!;
    const to = route[end]!;
    return {
      from,
      side: rightOf(from, to),
      length: distance(from, to),
      metres: typeof metres === "number" ? metres : metres[longest(route, start, end)]!,
    };
  });
  const atPoints = distancesAtPoints(pieces);

  return kept.flatMap((index, i) => {
    const point = route[index]!;
    const piece = pieces[i];
    const after = piece ?? pieces[i - 1]!;
    const before = pieces[i - 1] ?? after;
    const here = atPoints[i]!;
    const sides = here === 0 ? [after.side] : corner(before.side, after.side);
    const moved = sides.map((side) => ({
      x: point.x + side.x * here,
      z: point.z + side.z * here,
    }));
    return piece ? [...moved, ...changes(piece, here, atPoints[i + 1]!)] : moved;
  });
}

/** A straight part of the route. */
interface Piece {
  readonly from: Point;
  /** One metre to the right. */
  readonly side: Point;
  readonly length: number;
  /** The distance to the side that it should have. */
  readonly metres: number;
}

/** At each point, the largest distance that fits both pieces and can be reached gradually. */
function distancesAtPoints(pieces: readonly Piece[]): number[] {
  const all = [...pieces.map(({ metres }) => metres), Infinity].map((metres, i) =>
    Math.min(metres, pieces[i - 1]?.metres ?? Infinity),
  );
  for (const [i, { length }] of pieces.entries()) {
    all[i + 1] = Math.min(all[i + 1]!, all[i]! + length * SIDEWAYS);
  }
  for (const [i, { length }] of [...pieces.entries()].reverse()) {
    all[i] = Math.min(all[i]!, all[i + 1]! + length * SIDEWAYS);
  }
  return all;
}

/** Points inside a piece where it reaches its own distance, and where it starts to leave it. */
function changes({ from, side, length, metres }: Piece, start: number, end: number): Point[] {
  let reached = (metres - start) / SIDEWAYS;
  let left = length - (metres - end) / SIDEWAYS;
  // Too short for its own distance: turn back halfway.
  if (reached > left) reached = left = (reached + left) / 2;
  const places = left - reached < SAME_METRES ? [reached] : [reached, left];
  return places
    .filter((along) => along >= SAME_METRES && along <= length - SAME_METRES)
    .map((along) => {
      const across = Math.min(
        metres,
        start + along * SIDEWAYS,
        end + (length - along) * SIDEWAYS,
      );
      // The side is one metre to the right, so ahead is the same, a quarter turn to the left.
      return {
        x: from.x + side.z * along + side.x * across,
        z: from.z - side.x * along + side.z * across,
      };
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

/** The places in the list of the points to keep. The first and the last stay, unless all are the same. */
function withoutRepeats(route: readonly Point[]): number[] {
  const kept: number[] = [];
  const fromKept = (point: Point): number => distance(route[kept.at(-1)!]!, point);
  for (const [i, point] of route.entries()) {
    if (kept.length === 0 || fromKept(point) >= SAME_METRES) kept.push(i);
  }
  const last = route.at(-1);
  if (!last) return kept;
  while (kept.length > 1 && fromKept(last) < SAME_METRES) kept.pop();
  if (fromKept(last) > 0) kept.push(route.length - 1);
  return kept;
}

/** The longest piece between two points of the route. The others are hairs that were left out. */
function longest(route: readonly Point[], start: number, end: number): number {
  let best = start;
  let bestMetres = 0;
  for (let i = start; i < end; i++) {
    const metres = distance(route[i]!, route[i + 1]!);
    if (metres > bestMetres) {
      best = i;
      bestMetres = metres;
    }
  }
  return best;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

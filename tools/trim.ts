import type { Point } from "../src/contracts/world";
import type { RoadData } from "../src/world/map-file";
import { distanceBetween, isInside } from "./geometry.ts";
import { cleanOutline } from "./outline.ts";

/** Between a road and a wall, in metres, so that rounding never puts a wall on the road. */
const MARGIN = 0.1;
const CORNERS_OF_END = 8;

/**
 * Cuts away the parts of an outline that are on a road. What is left can be in several pieces, or
 * nothing. An outline that is on no road stays as it is.
 */
export function trimToRoads(outline: readonly Point[], roads: readonly RoadData[]): Point[][] {
  const strips = roads.flatMap((road) => {
    const line = road.points.map(([x, z]) => ({ x, z }));
    return line.slice(1).flatMap((b, i) => {
      const a = line[i]!;
      const reach = road.width / 2 + MARGIN;
      if (distanceBetween([a, b], outline) >= reach) return [];
      return [{ a, b, reach }];
    });
  });
  if (strips.length === 0) return [[...outline]];

  let pieces: Point[][] = [[...outline]];
  // A strip in the middle of a piece would leave a hole. It waits until the one next to it has
  // opened the piece from the side.
  // Strips that meet must not share a corner or a side, so each one is a hair wider.
  let waiting = strips.map(({ a, b, reach }, i) => stripAround(a, b, reach + (i + 1) * 1e-4));
  while (waiting.length > 0) {
    const later: Point[][] = [];
    for (const strip of waiting) {
      const left = pieces.map((piece) => subtract(piece, strip));
      if (left.includes(undefined)) later.push(strip);
      else pieces = left.flatMap((some) => some ?? []);
    }
    if (later.length === waiting.length) throw new Error("A road is completely inside a building");
    waiting = later;
  }
  return pieces.map(cleanOutline).filter((piece) => piece !== undefined);
}

/** All places closer than `reach` to a straight piece of road, with ends that are almost round. */
function stripAround(a: Point, b: Point, reach: number): Point[] {
  const heading = Math.atan2(b.z - a.z, b.x - a.x);
  // The corners of the ends are a bit further out, so that the sides between them are not too close.
  const radius = reach / Math.cos(Math.PI / CORNERS_OF_END / 2);
  const end = (centre: Point, from: number): Point[] =>
    Array.from({ length: CORNERS_OF_END + 1 }, (_, i) => {
      const inner = i > 0 && i < CORNERS_OF_END;
      const angle = from + (i / CORNERS_OF_END) * Math.PI;
      const r = inner ? radius : reach;
      return { x: centre.x + r * Math.cos(angle), z: centre.z + r * Math.sin(angle) };
    });
  return [...end(b, heading - Math.PI / 2), ...end(a, heading + Math.PI / 2)];
}

interface Crossing {
  readonly point: Point;
  /** Number of the side, and how far along it from 0 to 1. */
  readonly onOutline: number;
  readonly onHole: number;
  /** Following the outline, this is where it goes into the hole. */
  readonly enters: boolean;
}

/** What is left of an outline without the hole, or undefined if the hole is completely inside it. */
function subtract(anyOutline: readonly Point[], anyHole: readonly Point[]): Point[][] | undefined {
  const outline = sameDirection(anyOutline);
  const hole = sameDirection(anyHole);
  const crossings = findCrossings(outline, hole);
  if (crossings.length === 0) {
    if (isInside(outline[0]!, hole)) return [];
    return isInside(hole[0]!, outline) ? undefined : [[...anyOutline]];
  }

  // Follow the outline to the hole, go back along the side of the hole to where the outline comes
  // out, and so on until the start.
  const alongOutline = [...crossings].sort((a, b) => a.onOutline - b.onOutline);
  const alongHole = [...crossings].sort((a, b) => b.onHole - a.onHole);
  const next = (order: readonly Crossing[], c: Crossing): Crossing =>
    order[(order.indexOf(c) + 1) % order.length]!;
  const pieces: Point[][] = [];
  const used = new Set<Crossing>();
  for (const start of crossings) {
    if (start.enters || used.has(start)) continue;
    const piece: Point[] = [];
    for (let out = start; !used.has(out); ) {
      used.add(out);
      const enters = next(alongOutline, out);
      piece.push(out.point, ...cornersAfter(outline, out.onOutline, enters.onOutline), enters.point);
      out = next(alongHole, enters);
      piece.push(...cornersAfter(hole, out.onHole, enters.onHole).reverse());
    }
    pieces.push(piece);
  }
  return pieces;
}

function findCrossings(outline: readonly Point[], hole: readonly Point[]): Crossing[] {
  return outline.flatMap((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return hole.flatMap((c, j): Crossing[] => {
      const d = hole[(j + 1) % hole.length]!;
      const across = (d.x - c.x) * (b.z - a.z) - (d.z - c.z) * (b.x - a.x);
      if (across === 0) return [];
      const t = ((d.x - c.x) * (c.z - a.z) - (d.z - c.z) * (c.x - a.x)) / across;
      const u = ((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / across;
      if (t < 0 || t >= 1 || u < 0 || u >= 1) return [];
      const point = { x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) };
      return [{ point, onOutline: i + t, onHole: j + u, enters: across > 0 }];
    });
  });
}

/** The corners between two places on an outline, in its direction. */
function cornersAfter(outline: readonly Point[], from: number, to: number): Point[] {
  const corners: Point[] = [];
  const end = to > from ? to : to + outline.length;
  for (let i = Math.floor(from) + 1; i <= end; i++) corners.push(outline[i % outline.length]!);
  return corners;
}

function sameDirection(outline: readonly Point[]): Point[] {
  const twice = outline.reduce((sum, a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return sum + a.x * b.z - b.x * a.z;
  }, 0);
  return twice > 0 ? [...outline] : [...outline].reverse();
}

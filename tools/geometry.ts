import type { Bounds, Point } from "../src/contracts/world";

/** The part of the line from a to b that is inside the area, or undefined if there is none. */
export function clip(a: Point, b: Point, area: Bounds): [Point, Point] | undefined {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  let from = 0;
  let to = 1;
  // For each side: how fast the line goes out through it, and how much room there is.
  for (const [out, room] of [
    [-dx, a.x - area.minX],
    [dx, area.maxX - a.x],
    [-dz, a.z - area.minZ],
    [dz, area.maxZ - a.z],
  ] as const) {
    if (out === 0 && room < 0) return undefined;
    if (out < 0) from = Math.max(from, room / out);
    if (out > 0) to = Math.min(to, room / out);
  }
  if (from > to) return undefined;
  const at = (t: number): Point => ({ x: a.x + dx * t, z: a.z + dz * t });
  // The original points where possible, so that roads that meet still share the exact same point.
  return [from === 0 ? a : at(from), to === 1 ? b : at(to)];
}

/** Cuts a line off at the edge of the area. A line that leaves and comes back gives two parts. */
export function clipLine(points: readonly Point[], area: Bounds): Point[][] {
  const parts: Point[][] = [];
  let part: Point[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const inside = clip(a, b, area);
    if (!inside) continue;
    if (part.length === 0) parts.push((part = [inside[0]]));
    part.push(inside[1]);
    if (inside[1] !== b) part = [];
  }
  return parts;
}

/** True if any part of the outline is inside the area. */
export function isInArea(outline: readonly Point[], area: Bounds): boolean {
  return outline.some((a, i) => clip(a, outline[(i + 1) % outline.length]!, area) !== undefined);
}

/** Distance between a line and an outline. 0 if any part of the line is inside it. */
export function distanceBetween(line: readonly Point[], outline: readonly Point[]): number {
  // Without a side in between, all of the line is inside or none of it.
  if (isInside(line[0]!, outline)) return 0;
  let nearest = Infinity;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]!;
    const b = line[i]!;
    outline.forEach((c, j) => {
      const d = outline[(j + 1) % outline.length]!;
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) nearest = 0;
      const ends = [toSegment(a, c, d), toSegment(b, c, d), toSegment(c, a, b), toSegment(d, a, b)];
      nearest = Math.min(nearest, ...ends);
    });
  }
  return nearest;
}

export function isInside(p: Point, outline: readonly Point[]): boolean {
  let inside = false;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    if (a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) inside = !inside;
  });
  return inside;
}

function side(a: Point, b: Point, p: Point): boolean {
  return (b.x - a.x) * (p.z - a.z) > (b.z - a.z) * (p.x - a.x);
}

function toSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const squared = dx * dx + dz * dz;
  const along = squared === 0 ? 0 : ((p.x - a.x) * dx + (p.z - a.z) * dz) / squared;
  const t = Math.min(1, Math.max(0, along));
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

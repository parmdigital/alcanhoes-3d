import type { Point } from "../src/contracts/world";
import { type RoadData, WALL_THICKNESS } from "../src/world/map-file.ts";
import { distanceBetween } from "./geometry.ts";

export interface Line {
  readonly start: Point;
  readonly end: Point;
}

/** Lower or higher is not a garden wall, but a mistake in the measurement. */
export const LOWEST = 0.8;
export const HIGHEST = 3;
/** Free room between a wall and a street. */
export const CLEAR = 0.05;
const LARGEST_CHANGE = 0.8;
/** The search for walls did not look closer than this to a house. */
const LARGEST_GAP = 0.9;

export function pointOn({ start, end }: Line, t: number): Point {
  return { x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t };
}

export function lengthOf({ start, end }: Line): number {
  return Math.hypot(end.x - start.x, end.z - start.z);
}

/**
 * The height of a wall above the ground. The pixels of the LiDAR are wider than a wall, so many of
 * them are partly ground and too low. A high one out of every four is closer to the truth.
 */
export function measureHeight(line: Line, heightAbove: (p: Point) => number): number {
  const length = lengthOf(line);
  const across = { x: (line.end.z - line.start.z) / length, z: (line.start.x - line.end.x) / length };
  const steps = Math.ceil(length / 0.5);
  const heights = Array.from({ length: steps + 1 }, (_, i) => {
    const p = pointOn(line, i / steps);
    return Math.max(...[-0.25, 0, 0.25].map((d) => heightAbove({ x: p.x + across.x * d, z: p.z + across.z * d })));
  }).sort((a, b) => a - b);
  const height = heights[Math.floor(heights.length * 0.75)]!;
  return Math.min(HIGHEST, Math.max(LOWEST, height));
}

/** Puts a wall beside all streets with the smallest change: sideways, or a shorter end. */
export function moveOffRoads(line: Line, roads: readonly Pick<RoadData, "points" | "width">[]): Line {
  const length = lengthOf(line);
  const across = { x: (line.end.z - line.start.z) / length, z: (line.start.x - line.end.x) / length };
  for (let change = 0; change <= LARGEST_CHANGE; change += 0.05) {
    const sideways = (d: number): Line => {
      const move = ({ x, z }: Point): Point => ({ x: x + across.x * d, z: z + across.z * d });
      return { start: move(line.start), end: move(line.end) };
    };
    const shorterStart = { start: pointOn(line, change / length), end: line.end };
    const shorterEnd = { start: line.start, end: pointOn(line, 1 - change / length) };
    const free = [shorterStart, shorterEnd, sideways(change), sideways(-change)].find((l) => isBesideRoads(l, roads));
    if (free) return free;
  }
  throw new Error(`The wall at ${line.start.x}, ${line.start.z} is on a street`);
}

function isBesideRoads({ start, end }: Line, roads: readonly Pick<RoadData, "points" | "width">[]): boolean {
  return roads.every(({ points, width }) => {
    const centre = points.map(([x, z]) => ({ x, z }));
    return distanceBetween(centre, [start, end]) >= width / 2 + WALL_THICKNESS / 2 + CLEAR;
  });
}

/** Makes a wall that ends just before a house reach it. */
export function reachHouses(line: Line, isBuilt: (p: Point) => boolean): Line {
  const length = lengthOf(line);
  const reach = (from: Point, to: Point): Point => {
    for (let d = 0; d <= LARGEST_GAP; d += 0.05) {
      const p = pointOn({ start: from, end: to }, 1 + d / length);
      if (isBuilt(p)) return p;
    }
    return to;
  };
  return { start: reach(line.end, line.start), end: reach(line.start, line.end) };
}

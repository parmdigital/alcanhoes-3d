import type { Point } from "../src/contracts/world";
import { LEAVES_START, type TreeData } from "../src/world/map-file.ts";

export interface Tree extends Point {
  readonly height: number;
  readonly radius: number;
}

/** The distance in metres to the nearest street, house and garden wall. 0 or less is on it. */
export interface Distances {
  toRoad(p: Point): number;
  toHouse(p: Point): number;
  toWall(p: Point): number;
}

/** Free room around the middle of a trunk. */
export const ROOM = { road: 0.6, house: 0.8, wall: 0.45 };
/** Cars and people pass below leaves that hang over a street. */
export const OVER_STREET = 3;
const LARGEST_MOVE = 1;
const SMALLEST_RADIUS = 0.7;

/**
 * Makes a tree fit between the things of the game, which are simpler than the real ones. The trunk
 * may move a little, and the leaves may get smaller. Without room there is no tree.
 */
export function fitTree(tree: Tree, near: Distances): Tree | undefined {
  const place = findRoom(tree, near);
  if (!place) return undefined;
  let radius = Math.min(tree.radius, near.toHouse(place));
  if (tree.height * LEAVES_START < OVER_STREET) radius = Math.min(radius, near.toRoad(place));
  return radius < SMALLEST_RADIUS ? undefined : { ...place, height: tree.height, radius };
}

function findRoom({ x, z }: Point, near: Distances): Point | undefined {
  for (let move = 0; move <= LARGEST_MOVE + 0.01; move += 0.1) {
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * 2 * Math.PI;
      const p = { x: x + move * Math.sin(angle), z: z + move * Math.cos(angle) };
      const isFree =
        near.toRoad(p) >= ROOM.road && near.toHouse(p) >= ROOM.house && near.toWall(p) >= ROOM.wall;
      if (isFree) return p;
    }
  }
  return undefined;
}

/** The highest point of the leaves. `heightAbove` is NaN where something else is, such as a roof. */
export function measureTree({ x, z }: Point, radius: number, heightAbove: (p: Point) => number): number {
  let height = 0;
  for (let dx = -radius; dx <= radius; dx += 0.5) {
    for (let dz = -radius; dz <= radius; dz += 0.5) {
      if (Math.hypot(dx, dz) > radius) continue;
      const here = heightAbove({ x: x + dx, z: z + dz });
      if (here > height) height = here;
    }
  }
  return height;
}

const roundTo10cm = (metres: number): number => Math.round(metres * 10) / 10;
/** Down, so that it never touches what it was made smaller for. */
const downTo10cm = (metres: number): number => Math.floor(metres * 10 + 1e-6) / 10;

export function toData({ x, z, height, radius }: Tree): TreeData {
  return [Math.round(x * 100) / 100, Math.round(z * 100) / 100, roundTo10cm(height), downTo10cm(radius)];
}

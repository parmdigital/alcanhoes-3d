import * as THREE from "three";
import type { Point } from "../contracts/world";
import { type Building, TILES_COLOR } from "./buildings";
import { cutOutline } from "./cut";
import type { RoofData } from "./map-file";
import { fallAt, roofHeight } from "./roofs";
import { createRoofSurfaces } from "./tiles";
import { type Wall, wallsOf } from "./walls";

/** How far a roof sticks out of the wall, in metres. */
const REACH = 0.25;
export const THICKNESS = 0.08;
/** Windows end at least 20 cm below the roof, see openings.ts. An eave may not come down to them. */
const LARGEST_DROP = 0.19 - THICKNESS;
const SMALLEST_REACH = 0.08;
const UNDERSIDE = new THREE.Color(0xd8d2c4);

/** The edge of a roof outside one wall, seen from above. */
export interface Eave {
  /** The corners of the wall. */
  readonly start: Point;
  readonly end: Point;
  /** The same corners at the outer edge. */
  readonly outerStart: Point;
  readonly outerEnd: Point;
}

/** Eaves for a sloping roof, only along walls with open air in front. */
export function planEaves(
  footprint: readonly Point[],
  roof: RoofData,
  isBuilt: (p: Point) => boolean,
): Eave[] {
  if (roof.kind === "flat") return [];
  const walls = wallsOf(footprint);
  const reaches = walls.map((wall) => reachOf(wall, roof));

  // An eave that hits something goes away. That moves the corners of its neighbours, so look again.
  for (;;) {
    const eaves = walls.map((wall, i) => eaveOf(walls, reaches, wall, i));
    const bad = eaves.findIndex((eave, i) => reaches[i]! > 0 && !isFree(eave, walls[i]!, reaches[i]!, isBuilt));
    if (bad < 0) return eaves.filter((_, i) => reaches[i]! > 0);
    reaches[bad] = 0;
  }
}

function reachOf({ start, end, out }: Wall, roof: RoofData): number {
  const middle = { x: (start.x + end.x) / 2, z: (start.z + end.z) / 2 };
  const side = roof.kind === "gable" && fallAt(roof, middle) < 0 ? -1 : 1;
  const drop = side * (roof.fall[0] * out.x + roof.fall[1] * out.z); // for each metre out
  const reach = drop > 0 ? Math.min(REACH, LARGEST_DROP / drop) : REACH;
  return reach < SMALLEST_REACH ? 0 : reach;
}

function eaveOf(walls: readonly Wall[], reaches: readonly number[], wall: Wall, i: number): Eave {
  const before = (i + walls.length - 1) % walls.length;
  const after = (i + 1) % walls.length;
  const corner = (at: Point, other: number): Point => {
    const reach = reaches[i]!;
    const a = wall.out;
    const b = walls[other]!.out;
    // The outer edges of both walls meet here.
    const turn = a.x * b.z - a.z * b.x;
    const x = (reach * b.z - reaches[other]! * a.z) / turn;
    const z = (reaches[other]! * a.x - reach * b.x) / turn;
    // Nearly straight or very sharp corners: straight out of the wall.
    if (Math.abs(turn) < 0.2 || Math.hypot(x, z) > 2 * REACH) {
      return { x: at.x + a.x * reach, z: at.z + a.z * reach };
    }
    return { x: at.x + x, z: at.z + z };
  };
  return {
    start: wall.start,
    end: wall.end,
    outerStart: corner(wall.start, before),
    outerEnd: corner(wall.end, after),
  };
}

function isFree(
  { start, end, outerStart, outerEnd }: Eave,
  { length, out }: Wall,
  reach: number,
  isBuilt: (p: Point) => boolean,
): boolean {
  const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
  const forward = (outerEnd.x - outerStart.x) * (end.x - start.x) + (outerEnd.z - outerStart.z) * (end.z - start.z);
  if (forward <= 0) return false; // no room between two corners
  const margin = Math.min(0.2, 0.03 / length); // a neighbour may touch the corner itself
  const steps = Math.ceil(length / 0.1) + 1;
  for (let i = 0; i <= steps; i++) {
    const t = margin + ((1 - 2 * margin) * i) / steps;
    const inner = between(start, end, t);
    const outer = between(outerStart, outerEnd, t);
    if ([0.3, 0.6, 1].some((part) => isBuilt(between(inner, outer, part)))) return false;
    // Leave room for the eave of the house on the other side of a narrow gap.
    const isNearCorner = Math.min(t, 1 - t) * length < 2 * reach + 0.1;
    if (!isNearCorner && isBuilt({ x: inner.x + out.x * 2 * reach, z: inner.z + out.z * 2 * reach })) return false;
  }
  return true;
}

/** All eaves of the village in one mesh. */
export function drawEaves(buildings: readonly Building[], isBuilt: (p: Point) => boolean): THREE.Mesh {
  const surfaces = createRoofSurfaces();
  for (const { collider, roof, tiles } of buildings) {
    const color = new THREE.Color(tiles ?? TILES_COLOR);
    const edge = color.clone().multiplyScalar(0.8);
    const at = (p: Point, down = 0): [number, number, number] => [p.x, roofHeight(roof, p) - down, p.z];
    for (const { start, end, outerStart, outerEnd } of planEaves(collider.footprint, roof, isBuilt)) {
      // A ridge divides the eave at the end of a house.
      const split = (shape: Point[]): Point[][] =>
        roof.kind === "gable" ? cutOutline(shape, (p) => fallAt(roof, p)) : [shape];
      for (const piece of split([start, outerStart, outerEnd, end])) {
        for (let i = 2; i < piece.length; i++) {
          const [a, b, c] = [piece[0]!, piece[i - 1]!, piece[i]!];
          surfaces.tiled(color, roof, at(a), at(c), at(b));
          surfaces.plain(UNDERSIDE, at(a, THICKNESS), at(b, THICKNESS), at(c, THICKNESS));
        }
      }
      const face = (a: Point, b: Point): void => {
        surfaces.plain(edge, at(a, THICKNESS), at(a), at(b));
        surfaces.plain(edge, at(a, THICKNESS), at(b), at(b, THICKNESS));
      };
      const fallStart = fallAt(roof, outerStart);
      const fallEnd = fallAt(roof, outerEnd);
      if (roof.kind === "gable" && fallStart * fallEnd < 0) {
        const t = fallStart / (fallStart - fallEnd);
        const peak = {
          x: outerStart.x + t * (outerEnd.x - outerStart.x),
          z: outerStart.z + t * (outerEnd.z - outerStart.z),
        };
        face(outerStart, peak);
        face(peak, outerEnd);
      } else face(outerStart, outerEnd);
      // The two ends. Between two eaves they are hidden.
      face(start, outerStart);
      face(outerEnd, end);
    }
  }
  return surfaces.toMesh("eaves");
}

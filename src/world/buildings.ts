import * as THREE from "three";
import type { Collider, Point } from "../contracts/world";
import { cutOutline } from "./cut";
import type { RoofData } from "./map-file";
import { fallAt, roofHeight } from "./roofs";
import { createRoofSurfaces } from "./tiles";
import { facingOut } from "./walls";

const WALL = 0xeeebe2;
const FLAT_ROOF = new THREE.Color(0xb7b3a9);
/** Of a roof without its own colour. */
export const TILES_COLOR = 0xb9694a;

export interface Building {
  readonly collider: Collider;
  readonly roof: RoofData;
  /** The colour of the tiles on a sloping roof. */
  readonly tiles?: number;
  /** Without it, the walls are plain. */
  readonly paint?: Paint;
}

export interface Paint {
  readonly wall: number;
  /** The painted band along the ground. */
  readonly band: number;
  /** The altitude of its upper edge. */
  readonly bandTop: (p: Point) => number;
}

/** The flat pieces of a roof, seen from above: two or more when it has a ridge. */
export function roofPieces(footprint: readonly Point[], roof: RoofData): Point[][] {
  return roof.kind === "gable" ? cutOutline(footprint, (p) => fallAt(roof, p)) : [[...footprint]];
}

/** All buildings as blocks with simple roofs, in one mesh. Sloping roofs have tiles. */
export function drawBuildings(buildings: readonly Building[]): THREE.Mesh {
  const surfaces = createRoofSurfaces();

  for (const { collider, roof, paint, tiles } of buildings) {
    const tileColor = new THREE.Color(tiles ?? TILES_COLOR);
    const wall = new THREE.Color(paint?.wall ?? WALL);
    const band = new THREE.Color(paint?.band ?? WALL);
    const { footprint, bottom } = collider;
    const top = (p: Point): number => roofHeight(roof, p);

    // Either direction is allowed, but the drawn side of a wall depends on it.
    const corners = facingOut(footprint);
    corners.forEach((start, i) => {
      const end = corners[(i + 1) % corners.length]!;
      // Under a ridge the top of the wall has a peak, so the wall is drawn in two parts.
      const fallStart = fallAt(roof, start);
      const fallEnd = fallAt(roof, end);
      const t = fallStart / (fallStart - fallEnd);
      const peak = { x: start.x + t * (end.x - start.x), z: start.z + t * (end.z - start.z) };
      const line = roof.kind === "gable" && fallStart * fallEnd < 0 ? [start, peak, end] : [start, end];
      line.slice(1).forEach((b, n) => {
        const a = line[n]!;
        // Very low walls have no room for a band.
        const hasBand = paint && [a, b].every((p) => paint.bandTop(p) < top(p) - 0.5);
        const from = (p: Point): number => (hasBand ? paint.bandTop(p) : bottom);
        const strip = (color: THREE.Color, low: (p: Point) => number, high: (p: Point) => number): void => {
          surfaces.plain(color, [a.x, low(a), a.z], [a.x, high(a), a.z], [b.x, high(b), b.z]);
          surfaces.plain(color, [a.x, low(a), a.z], [b.x, high(b), b.z], [b.x, low(b), b.z]);
        };
        if (hasBand) strip(band, () => bottom, from);
        strip(wall, from, top);
      });
    });

    for (const piece of roofPieces(corners, roof)) {
      const shape = piece.map((p) => new THREE.Vector2(p.x, p.z));
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(shape, [])) {
        const [a, b, c] = [piece[i!]!, piece[j!]!, piece[k!]!];
        const triangle = [a, c, b].map((p): [number, number, number] => [p.x, top(p), p.z]);
        if (roof.kind === "flat") surfaces.plain(FLAT_ROOF, ...triangle);
        else surfaces.tiled(tileColor, roof, ...triangle);
      }
    }
  }

  return surfaces.toMesh("buildings");
}

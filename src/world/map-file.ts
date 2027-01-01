import type { Bounds, Surface } from "../contracts/world";

/** The files in public/data/, written by `npm run map`. Do not edit them by hand. */

/** The part of the village that is in the game: 500 by 500 metres around the centre. */
export const AREA: Bounds = { minX: -250, maxX: 250, minZ: -250, maxZ: 250 };

/** x and z in metres, rounded to 1 cm. */
export type Corner = readonly [x: number, z: number];

export interface RoadsFile {
  readonly credit: string;
  readonly licence: string;
  readonly roads: readonly RoadData[];
}

export interface RoadData {
  readonly id: string;
  readonly name?: string;
  readonly surface: Surface;
  readonly width: number;
  /** What the map does not say, and was filled in with a usual value. */
  readonly estimated: readonly ("surface" | "width")[];
  /** Cut off at the edge of the area. */
  readonly points: readonly Corner[];
}

export interface BuildingsFile {
  readonly credit: string;
  readonly licence: string;
  readonly buildings: readonly BuildingData[];
}

export interface BuildingData {
  /** Made from the position, so that it stays the same when the data is converted again. */
  readonly id: string;
  /** As in Collider. Buildings on the edge of the area are complete, so they stick out of it. */
  readonly footprint: readonly Corner[];
}

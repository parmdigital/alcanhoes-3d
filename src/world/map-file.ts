import type { Bounds, Surface } from "../contracts/world";
import type { HeightGrid } from "./height-grid";

/**
 * The files in public/data/, data/outlines.json and data/missing.json. Do not edit them by hand: they are written by
 * `npm run map`, `npm run terrain`, `npm run missing`, `npm run buildings`, `npm run walls`
 * and `npm run trees`.
 */

/** The part of the village that is in the game: 500 by 500 metres around the centre. */
export const AREA: Bounds = { minX: -250, maxX: 250, minZ: -250, maxZ: 250 };

export type TerrainGrid = Omit<HeightGrid, "heights">;

/**
 * Where the heights in terrain.bin are. The file has no header: only one number of 16 bits for each
 * point, smallest byte first. It is the altitude in centimetres.
 */
export const TERRAIN: TerrainGrid = { x: -250, z: -250, spacing: 2, columns: 251, rows: 251 };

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

/** data/outlines.json: the buildings as they are on the map. The game does not load it. */
export interface OutlinesFile {
  readonly credit: string;
  readonly licence: string;
  readonly buildings: readonly OutlineData[];
}

/** data/missing.json: roofs that the LiDAR found and that are not on the map. */
export interface MissingFile {
  readonly credit: string;
  readonly licence: string;
  readonly roofs: readonly MissingRoof[];
}

export interface MissingRoof extends OutlineData {
  /**
   * `added`: in the game, after a look at the aerial photo. `left out`: the human said no.
   * `small`: under 30 square metres, and not looked at one by one.
   */
  readonly status: "added" | "left out" | "small";
  readonly squareMetres: number;
  /** Above the ground, in metres. */
  readonly height: number;
}

export interface BuildingsFile {
  readonly credit: string;
  readonly licence: string;
  readonly buildings: readonly BuildingData[];
}

export interface OutlineData {
  /** Made from the position, so that it stays the same when the data is converted again. */
  readonly id: string;
  /** As in Collider. Buildings on the edge of the area are complete, so they stick out of it. */
  readonly footprint: readonly Corner[];
}

export interface BuildingData extends OutlineData {
  readonly roof: RoofData;
  /** True if the height was not measured and is only a usual one. */
  readonly estimated?: true;
}

/**
 * `flat` is level, `single` is one slope, and `gable` goes down on both sides of a ridge.
 * roofHeight in roofs.ts reads it.
 */
export interface RoofData {
  readonly kind: "flat" | "single" | "gable";
  /** Metres above sea level at `at`. For a gable that is a place on the ridge. */
  readonly altitude: number;
  readonly at: Corner;
  /** How many metres the roof goes down for each metre east and for each metre south. */
  readonly fall: readonly [east: number, south: number];
}

/** In metres. The LiDAR shows where a garden wall is, but not how thick, so this is a usual value. */
export const WALL_THICKNESS = 0.2;

export interface WallsFile {
  readonly credit: string;
  readonly licence: string;
  readonly walls: readonly WallData[];
}

/** A straight garden wall. It follows the ground. */
export interface WallData {
  /** Made from the position, as for buildings. */
  readonly id: string;
  /** The middle of both ends. */
  readonly start: Corner;
  readonly end: Corner;
  /** Above the ground, in metres. */
  readonly height: number;
}

/** data/tree-places.json: where trees were found. The game does not load it. */
export interface TreePlacesFile {
  readonly credit: string;
  readonly licence: string;
  readonly about: string;
  readonly places: readonly (readonly [x: number, z: number, radius: number])[];
}

export interface TreesFile {
  readonly credit: string;
  readonly licence: string;
  readonly trees: readonly TreeData[];
}

/** The middle of the trunk, the height of the top above the ground, and the radius of the leaves. In metres. */
export type TreeData = readonly [x: number, z: number, height: number, radius: number];

/** In all shapes the leaves begin at this part of the height. */
export const LEAVES_START = 0.4;
/** The trunk is this much thinner than the leaves. */
export const TRUNK_PART = 0.08;

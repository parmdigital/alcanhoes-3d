import type { Object3D } from "three";

/**
 * What the village (src/world) gives to the game (src/play, src/ui).
 * Units are metres: x = east, y = up, z = south. The origin is in origin.ts.
 * y is the altitude above sea level, as in the DGT data. Never assume that the ground is near 0.
 * Headings are radians clockwise from north: 0 = north (-z), PI / 2 = east (+x).
 *
 * All data, heightAt and surfaceAt cover the whole bounds once the world has loaded, and never change.
 * Only what is drawn under `object` may load or unload later.
 */
export interface World {
  /** Add this to the scene once. */
  readonly object: Object3D;
  /** The player and the cars must stay inside. */
  readonly bounds: Bounds;
  readonly colliders: readonly Collider[];
  readonly spawnPoints: readonly SpawnPoint[];
  readonly landmarks: readonly Landmark[];
  readonly roads: readonly Road[];

  /** Height of the ground, within 5 cm of what is drawn near the player. Outside the bounds, the height at the nearest edge. */
  heightAt(x: number, z: number): number;
  surfaceAt(x: number, z: number): Surface;
  /** Call when the player moves, so that far parts of `object` can load or unload. */
  update(x: number, z: number): void;
}

/** `onProgress` receives 0 to 1. The promise rejects if the village cannot load. */
export type LoadWorld = (onProgress?: (done: number) => void) => Promise<World>;

export type Surface = "road" | "calcada" | "grass" | "dirt";

export interface Point {
  readonly x: number;
  readonly z: number;
}

export interface Bounds {
  readonly minX: number;
  readonly maxX: number;
  readonly minZ: number;
  readonly maxZ: number;
}

/** A solid upright shape: a building or a wall. */
export interface Collider {
  readonly id: string;
  /** Corners in order around the shape, without repeating the first. Either direction. May be concave. */
  readonly footprint: readonly Point[];
  /** At or below the ground along the whole outline. */
  readonly bottom: number;
  /** The highest point, roof included. */
  readonly top: number;
}

export interface SpawnPoint extends Point {
  readonly id: string;
  readonly kind: "player" | "car";
  readonly heading: number;
}

/** The point is where a player can stand, such as in front of the door, never inside a collider. */
export interface Landmark extends Point {
  /** Never changes: missions and sounds refer to it. */
  readonly id: string;
  /** Shown to the player. */
  readonly name: string;
}

/** Roads that meet share a point with exactly the same x and z. Lines that only cross are not connected. */
export interface Road {
  readonly id: string;
  /** Missing when the map has no name for it. */
  readonly name?: string;
  readonly surface: Surface;
  readonly width: number;
  /** Centre line, at least two points. */
  readonly points: readonly Point[];
}

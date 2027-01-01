import type { Object3D } from "three";

/**
 * What the village (src/world) gives to the game (src/play, src/ui).
 * Units are metres: x = east, y = up, z = south. The origin is in origin.ts.
 * Headings are radians clockwise from north: 0 = north (-z), PI / 2 = east (+x).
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

  /** Height of the ground as drawn. Outside the bounds, the height at the nearest edge. */
  heightAt(x: number, z: number): number;
  surfaceAt(x: number, z: number): Surface;
  /** Call when the player moves, so that far parts can load or unload. */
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
  /** Corners in order around the shape, without repeating the first. May be concave. */
  readonly footprint: readonly Point[];
  readonly bottom: number;
  readonly top: number;
}

export interface SpawnPoint extends Point {
  readonly id: string;
  readonly kind: "player" | "car";
  readonly heading: number;
}

export interface Landmark extends Point {
  readonly id: string;
  /** Shown to the player. */
  readonly name: string;
}

export interface Road {
  readonly id: string;
  /** Missing when the map has no name for it. */
  readonly name?: string;
  readonly surface: Surface;
  readonly width: number;
  /** Centre line, at least two points. */
  readonly points: readonly Point[];
}

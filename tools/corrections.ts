import type { Corner, RoadData } from "../src/world/map-file";

/** data/road-corrections.json: where the roads really are. Measured once, and not written by a command. */
export interface RoadCorrectionsFile {
  readonly credit: string;
  readonly licence: string;
  readonly roads: readonly RoadCorrection[];
}

export interface RoadCorrection {
  readonly id: string;
  /** The points on the map when the road was measured. */
  readonly was: readonly Corner[];
  readonly width: number;
  readonly points: readonly Corner[];
}

/** Gives the roads of the map their measured centre line and width. */
export function correctRoads(
  roads: readonly RoadData[],
  corrections: readonly RoadCorrection[],
): RoadData[] {
  for (const { id } of corrections) {
    if (!roads.some((road) => road.id === id)) throw new Error(`There is no road ${id} to correct`);
  }
  return roads.map((road) => {
    const correction = corrections.find(({ id }) => id === road.id);
    if (!correction) return road;
    // The correction would undo whatever has changed on the map.
    if (String(correction.was) !== String(road.points)) {
      throw new Error(`Road ${road.id} has changed on the map. Measure it again`);
    }
    return {
      ...road,
      width: correction.width,
      estimated: road.estimated.filter((what) => what !== "width"),
      points: correction.points,
    };
  });
}

import type { Bounds } from "../src/contracts/world";
import type { BuildingData } from "../src/world/map-file";
import { isInArea } from "./geometry.ts";
import { cleanOutline } from "./outline.ts";
import { toGame } from "./project.ts";

/**
 * Reads the Microsoft building outlines, one GeoJSON feature per line, and keeps those that are at
 * least partly inside the area. It stops with an error rather than lose a building without notice.
 */
export async function readBuildings(
  lines: AsyncIterable<string> | Iterable<string>,
  area: Bounds,
): Promise<BuildingData[]> {
  const buildings = new Map<string, BuildingData>();
  let number = 0;
  for await (const line of lines) {
    number++;
    if (line.trim() === "") continue;
    try {
      const building = readBuilding(line, area);
      if (!building) continue;
      if (buildings.has(building.id)) throw new Error(`There are two buildings ${building.id}`);
      buildings.set(building.id, building);
    } catch (error) {
      throw new Error(`Building outlines, line ${number}: ${(error as Error).message}`);
    }
  }
  return [...buildings.values()].sort((a, b) => (a.id < b.id ? -1 : 1));
}

function readBuilding(line: string, area: Bounds): BuildingData | undefined {
  const { geometry } = JSON.parse(line) as {
    geometry?: { type?: string; coordinates?: [number, number][][] };
  };
  const ring = geometry?.coordinates?.[0];
  if (geometry?.type !== "Polygon" || !Array.isArray(ring)) throw new Error("Not a polygon");

  const outline = ring.map(([longitude, latitude]) => toGame(longitude, latitude));
  if (!isInArea(outline, area)) return undefined;
  if (geometry.coordinates!.length > 1) throw new Error("It has a courtyard, which is not supported yet");
  const footprint = cleanOutline(outline);
  if (!footprint) throw new Error("The outline is not usable");

  const xs = footprint.map((p) => p.x);
  const zs = footprint.map((p) => p.z);
  const x = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
  const z = Math.round((Math.min(...zs) + Math.max(...zs)) / 2);
  return { id: `b${x},${z}`, footprint: footprint.map((p) => [p.x, p.z] as const) };
}

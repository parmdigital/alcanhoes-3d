import * as THREE from "three";
import type { Collider, LoadWorld, Point, Road, World } from "../contracts/world";
import { drawBuildings } from "./buildings";
import { AREA, type BuildingsFile, type Corner, type RoadsFile } from "./map-file";
import { drawRoads, surfaceOn } from "./roads";
import { drawGround, readTerrain, type Terrain } from "./terrain";

/** From the highest ground around the building. A stand-in until the real heights (A2.2). */
const BUILDING_HEIGHT = 4;
/** How deep walls go into the ground, so that no gap shows on a slope. */
const FOUNDATION = 0.3;

/** The real village, from the files that `npm run map` and `npm run terrain` write. */
export const loadVillage: LoadWorld = async (onProgress) => {
  const [roads, buildings, terrain] = await Promise.all([
    load("roads.json").then((file) => file.json() as Promise<RoadsFile>),
    load("buildings.json").then((file) => file.json() as Promise<BuildingsFile>),
    load("terrain.bin").then((file) => file.arrayBuffer()),
  ]);
  const village = createVillage(roads, buildings, readTerrain(terrain));
  onProgress?.(1);
  return village;
};

async function load(name: string): Promise<Response> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`);
  if (!response.ok) throw new Error(`Could not load ${name}: ${response.status}`);
  return response;
}

export function createVillage(
  roadsFile: RoadsFile,
  buildingsFile: BuildingsFile,
  terrain: Terrain,
): World {
  const roads: Road[] = roadsFile.roads.map(({ id, name, surface, width, points }) => ({
    id,
    ...(name !== undefined && { name }),
    surface,
    width,
    points: points.map(toPoint),
  }));
  const colliders: Collider[] = buildingsFile.buildings.map((building) => {
    const footprint = building.footprint.map(toPoint);
    const ground = groundAlong(footprint, terrain);
    return {
      id: building.id,
      footprint,
      bottom: Math.min(...ground) - FOUNDATION,
      top: Math.max(...ground) + BUILDING_HEIGHT,
    };
  });

  const object = new THREE.Group();
  object.name = "village";
  object.add(drawGround(terrain), ...drawRoads(roads, terrain), drawBuildings(colliders));

  return {
    object,
    bounds: AREA,
    colliders,
    spawnPoints: [
      // On Rua Paulino da Cunha e Silva, next to the centre, looking along the street.
      { id: "start", kind: "player", x: 3, z: -7.6, heading: -0.38 },
    ],
    landmarks: [], // A4.1 and A4.2
    roads,
    heightAt: terrain.heightAt,
    surfaceAt: (x, z) => surfaceOn(roads, { x, z }),
    update: () => {}, // Small enough to be loaded whole.
  };
}

/** Heights of the ground at least every half metre along the walls. */
function groundAlong(footprint: readonly Point[], { heightAt }: Terrain): number[] {
  return footprint.flatMap((a, i) => {
    const b = footprint[(i + 1) % footprint.length]!;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
    return Array.from({ length: steps }, (_, step) => {
      const t = step / steps;
      return heightAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    });
  });
}

function toPoint([x, z]: Corner): Point {
  return { x, z };
}

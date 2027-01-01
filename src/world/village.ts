import * as THREE from "three";
import type { Collider, LoadWorld, Point, Road, World } from "../contracts/world";
import { drawBuildings } from "./buildings";
import { AREA, type BuildingsFile, type Corner, type RoadsFile } from "./map-file";
import { drawRoads, surfaceOn } from "./roads";

// Both are stand-ins until the DGT height data arrives (A2.1). The real village is not flat.
const GROUND = 50;
const BUILDING_HEIGHT = 4;
/** Larger than the area, so that the player does not see where the world ends. */
const GROUND_SIZE = 1500;

/** The real village, from the files that `npm run map` writes. */
export const loadVillage: LoadWorld = async (onProgress) => {
  const [roads, buildings] = await Promise.all([
    load<RoadsFile>("roads.json"),
    load<BuildingsFile>("buildings.json"),
  ]);
  const village = createVillage(roads, buildings);
  onProgress?.(1);
  return village;
};

async function load<T>(name: string): Promise<T> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`);
  if (!response.ok) throw new Error(`Could not load ${name}: ${response.status}`);
  return (await response.json()) as T;
}

export function createVillage(roadsFile: RoadsFile, buildingsFile: BuildingsFile): World {
  const roads: Road[] = roadsFile.roads.map(({ id, name, surface, width, points }) => ({
    id,
    ...(name !== undefined && { name }),
    surface,
    width,
    points: points.map(toPoint),
  }));
  const colliders: Collider[] = buildingsFile.buildings.map(({ id, footprint }) => ({
    id,
    footprint: footprint.map(toPoint),
    bottom: GROUND,
    top: GROUND + BUILDING_HEIGHT,
  }));

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(GROUND_SIZE, GROUND_SIZE).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x8a9a5b }),
  );
  ground.name = "ground";
  ground.position.y = GROUND;
  const object = new THREE.Group();
  object.name = "village";
  object.add(ground, ...drawRoads(roads, GROUND), drawBuildings(colliders));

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
    heightAt: () => GROUND,
    surfaceAt: (x, z) => surfaceOn(roads, { x, z }),
    update: () => {}, // Small enough to be loaded whole.
  };
}

function toPoint([x, z]: Corner): Point {
  return { x, z };
}

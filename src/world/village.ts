import * as THREE from "three";
import type { Collider, LoadWorld, Point, Road, World } from "../contracts/world";
import { type Building, drawBuildings, roofPieces } from "./buildings";
import { drawEaves } from "./eaves";
import { drawFacades } from "./facades";
import { AREA, type BuildingsFile, type Corner, type RoadsFile, type WallsFile } from "./map-file";
import { drawGardenWalls, toPieces } from "./garden-walls";
import { planOpenings } from "./openings";
import { drawRoads, surfaceOn } from "./roads";
import { roofHeight } from "./roofs";
import { chooseStyles, chooseTiles, LANDMARK_BUILDINGS } from "./styles";
import { drawGround, readTerrain, type Terrain } from "./terrain";
import { FOUNDATION, groundAlong } from "./ground-along";
import { createFinder, isInside } from "./walls";

/** Houses closer than this must not look the same. */
const NEIGHBOUR_METRES = 3;

/** The real village, from the files that the tools write (see map-file.ts). */
export const loadVillage: LoadWorld = async (onProgress) => {
  const [roads, buildings, walls, terrain] = await Promise.all([
    load("roads.json").then((file) => file.json() as Promise<RoadsFile>),
    load("buildings.json").then((file) => file.json() as Promise<BuildingsFile>),
    load("walls.json").then((file) => file.json() as Promise<WallsFile>),
    load("terrain.bin").then((file) => file.arrayBuffer()),
  ]);
  const village = createVillage(roads, buildings, walls, readTerrain(terrain));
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
  wallsFile: WallsFile,
  terrain: Terrain,
): World {
  const roads: Road[] = roadsFile.roads.map(({ id, name, surface, width, points }) => ({
    id,
    ...(name !== undefined && { name }),
    surface,
    width,
    points: points.map(toPoint),
  }));
  const shapes = buildingsFile.buildings.map(({ id, footprint: corners, roof }): Building => {
    const footprint = corners.map(toPoint);
    const bottom = Math.min(...groundAlong(footprint, terrain)) - FOUNDATION;
    // The highest point of a roof is always at a corner of one of its pieces.
    const top = Math.max(...roofPieces(footprint, roof).flat().map((p) => roofHeight(roof, p)));
    return { collider: { id, footprint, bottom, top }, roof, tiles: chooseTiles(id) };
  });
  const colliders: Collider[] = shapes.map((shape) => shape.collider);

  const { heightAt } = terrain;
  const finder = createFinder(colliders, roads);
  const styles = chooseStyles(
    colliders.map(({ id }) => id),
    (index) => finder.buildingsNear(index, NEIGHBOUR_METRES),
  );
  const garden = wallsFile.walls.flatMap((wall) => toPieces(wall, terrain));
  const isWalled = createFinder(garden.map(({ collider }) => collider), []).isBuilt;
  const houses = shapes.map((shape, i) => {
    const style = styles[i]!;
    if (LANDMARK_BUILDINGS.some((p) => isInside(p, shape.collider.footprint))) {
      return { building: shape, style, openings: [] };
    }
    const { wall, trim: band, bandHeight } = style;
    const bandTop = ({ x, z }: Point): number => heightAt(x, z) + bandHeight;
    const openings = planOpenings(shape, style, { finder, isWalled, heightAt });
    return { building: { ...shape, paint: { wall, band, bandTop } }, style, openings };
  });

  const object = new THREE.Group();
  object.name = "village";
  object.add(
    drawGround(terrain),
    ...drawRoads(roads, terrain),
    drawBuildings(houses.map(({ building }) => building)),
    drawEaves(shapes, finder.isBuilt),
    drawGardenWalls(garden),
    ...drawFacades(houses),
  );

  return {
    object,
    bounds: AREA,
    colliders: [...colliders, ...garden.map(({ collider }) => collider)],
    spawnPoints: [
      // On Rua Paulino da Cunha e Silva, next to the centre, looking along the street.
      { id: "start", kind: "player", x: 3, z: -7.6, heading: -0.38 },
      // Parked on the right of the same street, a few steps ahead.
      { id: "car", kind: "car", x: 3.71, z: -16.4, heading: -0.536 },
    ],
    landmarks: [], // A4.1 and A4.2
    roads,
    heightAt,
    surfaceAt: (x, z) => surfaceOn(roads, { x, z }),
    update: () => {}, // Small enough to be loaded whole.
  };
}

function toPoint([x, z]: Corner): Point {
  return { x, z };
}

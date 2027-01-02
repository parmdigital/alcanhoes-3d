import * as THREE from "three";
import type { Collider, LoadWorld, Point, Road, World } from "../contracts/world";
import { type Building, drawBuildings, roofPieces } from "./buildings";
import { CHURCH, CHURCH_BUILDING, churchColliders, drawChurch } from "./church";
import { drawEaves } from "./eaves";
import { drawFacades } from "./facades";
import { AREA, type BuildingsFile, type Corner, type RoadsFile, type TreesFile, TRUNK_PART, type WallsFile } from "./map-file";
import { drawGardenWalls, toPieces } from "./garden-walls";
import { planOpenings } from "./openings";
import { drawRoads, surfaceOn } from "./roads";
import { roofHeight } from "./roofs";
import { chooseStyles, chooseTiles, LANDMARK_BUILDINGS } from "./styles";
import { drawGround, readTerrain, type Terrain } from "./terrain";
import { FOUNDATION, groundAlong } from "./ground-along";
import { drawTrees, squareAround, toTrees, type Tree } from "./trees";
import { createFinder, isInside } from "./walls";

/** Houses closer than this must not look the same. */
const NEIGHBOUR_METRES = 3;
/** A person who leaves a house needs this much room beside a trunk. */
const BESIDE_TRUNK = 0.35;

/** The names of what is high enough. Doors and windows are flat, and hills are too wide to matter. */
const CASTS_SHADOW = new Set(["buildings", "church", "eaves", "garden-walls", "trees"]);

/** The real village, from the files that the tools write (see map-file.ts). */
export const loadVillage: LoadWorld = async (onProgress) => {
  const [roads, buildings, walls, trees, terrain] = await Promise.all([
    load("roads.json").then((file) => file.json() as Promise<RoadsFile>),
    load("buildings.json").then((file) => file.json() as Promise<BuildingsFile>),
    load("walls.json").then((file) => file.json() as Promise<WallsFile>),
    load("trees.json").then((file) => file.json() as Promise<TreesFile>),
    load("terrain.bin").then((file) => file.arrayBuffer()),
  ]);
  const village = createVillage({ roads, buildings, walls, trees }, readTerrain(terrain));
  onProgress?.(1);
  return village;
};

async function load(name: string): Promise<Response> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/${name}`);
  if (!response.ok) throw new Error(`Could not load ${name}: ${response.status}`);
  return response;
}

export interface VillageFiles {
  readonly roads: RoadsFile;
  readonly buildings: BuildingsFile;
  readonly walls: WallsFile;
  readonly trees: TreesFile;
}

export function createVillage(files: VillageFiles, terrain: Terrain): World {
  const roads: Road[] = files.roads.roads.map(({ id, name, surface, width, points }) => ({
    id,
    ...(name !== undefined && { name }),
    surface,
    width,
    points: points.map(toPoint),
  }));
  const plain = files.buildings.buildings.filter(({ id }) => id !== CHURCH_BUILDING);
  const shapes = plain.map(({ id, footprint: corners, roof }): Building => {
    const footprint = corners.map(toPoint);
    const bottom = Math.min(...groundAlong(footprint, terrain)) - FOUNDATION;
    // The highest point of a roof is always at a corner of one of its pieces.
    const top = Math.max(...roofPieces(footprint, roof).flat().map((p) => roofHeight(roof, p)));
    return { collider: { id, footprint, bottom, top }, roof, tiles: chooseTiles(id) };
  });
  const colliders: Collider[] = [...shapes.map((shape) => shape.collider), ...churchColliders()];

  const { heightAt } = terrain;
  const finder = createFinder(colliders, roads);
  const styles = chooseStyles(
    colliders.map(({ id }) => id),
    (index) => finder.buildingsNear(index, NEIGHBOUR_METRES),
  );
  const garden = files.walls.walls.flatMap((wall) => toPieces(wall, terrain));
  const trees = toTrees(files.trees.trees, terrain);
  const isWalled = createFinder([...garden.map(({ collider }) => collider), ...trees.map(roomAround)], []).isBuilt;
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
    ...drawTrees(trees),
    ...drawFacades(houses),
    drawChurch(),
  );
  object.children.forEach((part) => {
    part.receiveShadow = true;
    part.castShadow = CASTS_SHADOW.has(part.name);
  });

  return {
    object,
    bounds: AREA,
    colliders: [...colliders, ...[...garden, ...trees].map(({ collider }) => collider)],
    spawnPoints: [
      // On Rua Paulino da Cunha e Silva, next to the centre, looking along the street.
      { id: "start", kind: "player", x: 3, z: -7.6, heading: -0.38 },
      // Parked on the right of the same street, a few steps ahead.
      { id: "car", kind: "car", x: 3.71, z: -16.4, heading: -0.536 },
    ],
    landmarks: [CHURCH], // more in A4.2
    roads,
    heightAt,
    surfaceAt: (x, z) => surfaceOn(roads, { x, z }),
    update: () => {}, // Small enough to be loaded whole.
  };
}

/** The trunk of a tree and the room around it, where no door may open. */
function roomAround({ collider, place, radius }: Tree): Collider {
  return { ...collider, footprint: squareAround(place, radius * TRUNK_PART + BESIDE_TRUNK) };
}

function toPoint([x, z]: Corner): Point {
  return { x, z };
}

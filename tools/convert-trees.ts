import { readFileSync } from "node:fs";
import type { Point } from "../src/contracts/world";
import { AREA, type BuildingsFile, type RoadsFile, type TreePlacesFile, type TreesFile, WALL_THICKNESS, type WallsFile } from "../src/world/map-file.ts";
import { distanceBetween } from "./geometry.ts";
import { pixelIn } from "./heights.ts";
import { readSheets } from "./sheets.ts";
import { type Distances, fitTree, measureTree, toData } from "./trees.ts";
import { writeItems } from "./write.ts";

// `npm run trees`: measures the trees in data/tree-places.json with the DGT LiDAR, and keeps them
// clear of the streets, houses and garden walls of the game. Run it after the other converters.

/** Higher is a mast or a mistake. */
const HIGHEST = 25;
const FAR = 10;

const load = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const ground = pixelIn(readSheets("MDT"));
const surface = pixelIn(readSheets("MDS"));
const toPoint = ([x, z]: readonly [number, number]): Point => ({ x, z });

interface Shape {
  readonly points: readonly Point[];
  readonly margin: number;
}
const houses = load<BuildingsFile>("public/data/buildings.json").buildings.map(
  ({ footprint }): Shape => ({ points: footprint.map(toPoint), margin: 0 }),
);
const roads = load<RoadsFile>("public/data/roads.json").roads.flatMap(({ points, width }) =>
  points.slice(1).map((end, i): Shape => ({ points: [toPoint(points[i]!), toPoint(end)], margin: width / 2 })),
);
const walls = load<WallsFile>("public/data/walls.json").walls.map(
  ({ start, end }): Shape => ({ points: [toPoint(start), toPoint(end)], margin: WALL_THICKNESS / 2 }),
);

/** Further away than FAR it does not matter how far. */
function distanceTo(shapes: readonly Shape[]): (p: Point) => number {
  const boxed = shapes.map((shape) => {
    const xs = shape.points.map(({ x }) => x);
    const zs = shape.points.map(({ z }) => z);
    const reach = FAR + shape.margin;
    return { ...shape, minX: Math.min(...xs) - reach, maxX: Math.max(...xs) + reach, minZ: Math.min(...zs) - reach, maxZ: Math.max(...zs) + reach };
  });
  return (p) => {
    let nearest = FAR;
    for (const { points, margin, minX, maxX, minZ, maxZ } of boxed) {
      if (p.x < minX || p.x > maxX || p.z < minZ || p.z > maxZ) continue;
      nearest = Math.min(nearest, distanceBetween([p, p], points) - margin);
    }
    return nearest;
  };
}
const near: Distances = { toRoad: distanceTo(roads), toHouse: distanceTo(houses), toWall: distanceTo(walls) };

const file = load<TreePlacesFile>("data/tree-places.json");
const isRoof = (p: Point): boolean => near.toHouse(p) < 0.5;
const heightAbove = (p: Point): number => (isRoof(p) ? NaN : surface(p.x, p.z) - ground(p.x, p.z));
let moved = 0;
let smaller = 0;
let left = 0;
const trees = file.places.flatMap(([x, z, radius]) => {
  const found = { x, z, radius, height: Math.min(HIGHEST, measureTree({ x, z }, radius, heightAbove)) };
  const tree = fitTree(found, near);
  const margin = 0.5;
  if (!tree || tree.x < AREA.minX + margin || tree.x > AREA.maxX - margin || tree.z < AREA.minZ + margin || tree.z > AREA.maxZ - margin) {
    left++;
    return [];
  }
  if (tree.x !== x || tree.z !== z) moved++;
  if (tree.radius < radius) smaller++;
  return [toData(tree)];
});

const result: TreesFile = { credit: file.credit, licence: file.licence, trees };
writeItems("public/data/trees.json", result, trees);
const heights = trees.map(([, , height]) => height).sort((a, b) => a - b);
console.log(`${file.places.length} places, ${trees.length} trees. ${moved} moved, ${smaller} made smaller, ${left} left out.`);
console.log(`Heights: lowest ${heights[0]}, middle ${heights[heights.length >> 1]}, highest ${heights.at(-1)} m.`);

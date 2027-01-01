import { readFileSync } from "node:fs";
import type { Point } from "../src/contracts/world";
import { AREA, type BuildingsFile, type RoadsFile, type WallData, type WallsFile } from "../src/world/map-file.ts";
import { GARDEN_WALLS } from "./decisions.ts";
import { lengthOf, measureHeight, moveOffRoads, reachHouses } from "./garden-walls.ts";
import { clip, isInside } from "./geometry.ts";
import { pixelIn } from "./heights.ts";
import { roundToCm } from "./project.ts";
import { readSheets } from "./sheets.ts";
import { writeItems } from "./write.ts";

// `npm run walls`: measures the garden walls in decisions.ts with the DGT LiDAR, and puts them
// beside the streets of the game. Run it after `npm run map` and `npm run buildings`.

const ground = pixelIn(readSheets("MDT"));
const surface = pixelIn(readSheets("MDS"));
const { roads } = JSON.parse(readFileSync("public/data/roads.json", "utf8")) as RoadsFile;
const { buildings } = JSON.parse(readFileSync("public/data/buildings.json", "utf8")) as BuildingsFile;
const outlines = buildings.map(({ footprint }) => footprint.map(([x, z]) => ({ x, z })));

const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);

const walls = GARDEN_WALLS.map(([x1, z1, x2, z2]): WallData => {
  const found = { start: { x: x1, z: z1 }, end: { x: x2, z: z2 } };
  const height = measureHeight(found, ({ x, z }) => surface(x, z) - ground(x, z));
  const reaching = reachHouses(found, (p) => outlines.some((outline) => isInside(p, outline)));
  const inArea = clip(reaching.start, reaching.end, AREA);
  if (!inArea) throw new Error(`The wall at ${x1}, ${z1} is outside the area`);
  const { start, end } = moveOffRoads({ start: inArea[0], end: inArea[1] }, roads);
  const moved = Math.max(distance(start, inArea[0]), distance(end, inArea[1]));
  if (moved > 0) console.log(`The wall at ${x1}, ${z1} moved ${moved.toFixed(2)} m, or is that much shorter, because of a street.`);
  return {
    id: `w${Math.round((start.x + end.x) / 2)},${Math.round((start.z + end.z) / 2)}`,
    start: [roundToCm(start.x), roundToCm(start.z)],
    end: [roundToCm(end.x), roundToCm(end.z)],
    height: Math.round(height * 10) / 10,
  };
});

const result: WallsFile = {
  credit: "Fonte: Direção-Geral do Território (DGT), adaptado",
  licence: "https://creativecommons.org/licenses/by/4.0/",
  walls,
};
writeItems("public/data/walls.json", result, walls);
const metres = walls.reduce((sum, { start: [x, z], end }) => sum + lengthOf({ start: { x, z }, end: { x: end[0], z: end[1] } }), 0);
console.log(`${walls.length} garden walls, ${Math.round(metres)} m. Heights: ${walls.map((w) => w.height).sort().join(" ")}`);

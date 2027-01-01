import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { AREA, type BuildingsFile, type Corner, type RoadsFile } from "../src/world/map-file.ts";
import { readBuildings } from "./footprints.ts";
import { distanceBetween } from "./geometry.ts";
import { readRoads } from "./osm.ts";

// `npm run map`: turns the downloads of task H1 into the two small files that the game loads.

const STREETS = "data/raw/alcanhoes.osm";
const OUTLINES = "data/raw/ms-buildings-033110033.csv.gz";
for (const path of [STREETS, OUTLINES]) {
  if (!existsSync(path)) throw new Error(`${path} is missing. See task H1 in docs/en/02_PLAN.md`);
}

const roads = readRoads(readFileSync(STREETS, "utf8"), AREA);
const unzip = createGunzip();
const [buildings] = await Promise.all([
  readBuildings(createInterface({ input: unzip }), AREA),
  pipeline(createReadStream(OUTLINES), unzip), // also reports a damaged download
]);
if (roads.length === 0 || buildings.length === 0) throw new Error("There is nothing in the area");

// Separate files, because the licences are different.
mkdirSync("public/data", { recursive: true });
const roadsFile: RoadsFile = {
  credit: "© OpenStreetMap contributors",
  licence: "https://opendatacommons.org/licenses/odbl/1-0/",
  roads,
};
const buildingsFile: BuildingsFile = {
  credit: "Microsoft Building Footprints",
  licence: "https://cdla.dev/permissive-2-0/",
  buildings,
};
write("public/data/roads.json", roadsFile, roads);
write("public/data/buildings.json", buildingsFile, buildings);

const points = (corners: readonly Corner[]) => corners.map(([x, z]) => ({ x, z }));
const gaps = buildings.map(({ id, footprint }) => {
  const near = roads.map((r) => ({
    road: r.name ?? r.id,
    gap: distanceBetween(points(r.points), points(footprint)),
    half: r.width / 2,
  }));
  return { id, on: near.find((n) => n.gap === 0), touches: near.some((n) => n.gap < n.half) };
});
console.log(`${roads.length} roads, ${buildings.length} buildings.`);
console.log(`${gaps.filter((g) => g.touches).length} buildings are partly on a road of the estimated width.`);
console.log("Buildings on the centre line of a road:");
for (const { id, on } of gaps) if (on) console.log(`  ${id}  ${on.road}`);

/** One item per line, so that changes are easy to see in Git. */
function write(path: string, file: object, items: readonly unknown[]): void {
  const rows = items.map((item) => JSON.stringify(item)).join(",\n");
  const json = JSON.stringify(file, (_key, value) => (value === items ? "ITEMS" : value), 2);
  writeFileSync(path, json.replace('"ITEMS"', () => `[\n${rows}\n]`) + "\n");
}

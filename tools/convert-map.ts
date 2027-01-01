import { createReadStream, existsSync, mkdirSync, readFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { AREA, type Corner, type OutlinesFile, type RoadsFile } from "../src/world/map-file.ts";
import { correctRoads, type RoadCorrectionsFile } from "./corrections.ts";
import { readBuildings } from "./footprints.ts";
import { distanceBetween } from "./geometry.ts";
import { readRoads } from "./osm.ts";
import { writeItems } from "./write.ts";

// `npm run map`: turns the downloads of task H1, and the corrections of task A2.4, into the roads that the game loads
// and the outlines that `npm run buildings` needs. Run that one afterwards.

const STREETS = "data/raw/alcanhoes.osm";
const OUTLINES = "data/raw/ms-buildings-033110033.csv.gz";
for (const path of [STREETS, OUTLINES]) {
  if (!existsSync(path)) throw new Error(`${path} is missing. See task H1 in docs/en/02_PLAN.md`);
}

const corrections = JSON.parse(readFileSync("data/road-corrections.json", "utf8")) as RoadCorrectionsFile;
const roads = correctRoads(readRoads(readFileSync(STREETS, "utf8"), AREA), corrections.roads);
const unzip = createGunzip();
const [buildings] = await Promise.all([
  readBuildings(createInterface({ input: unzip }), AREA),
  pipeline(createReadStream(OUTLINES), unzip), // also reports a damaged download
]);
if (roads.length === 0 || buildings.length === 0) throw new Error("There is nothing in the area");

// Separate files, because the licences are different.
mkdirSync("public/data", { recursive: true });
const roadsFile: RoadsFile = {
  credit: corrections.credit,
  licence: corrections.licence,
  roads,
};
const outlinesFile: OutlinesFile = {
  credit: "Microsoft Building Footprints",
  licence: "https://cdla.dev/permissive-2-0/",
  buildings,
};
writeItems("public/data/roads.json", roadsFile, roads);
writeItems("data/outlines.json", outlinesFile, buildings);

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
console.log(`${gaps.filter((g) => g.touches).length} buildings are partly on a road. \`npm run buildings\` cuts those parts away.`);
console.log("Buildings on the centre line of a road:");
for (const { id, on } of gaps) if (on) console.log(`  ${id}  ${on.road}`);

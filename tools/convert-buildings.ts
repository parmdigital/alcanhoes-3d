import { existsSync, readFileSync } from "node:fs";
import { createHeightAt } from "../src/world/height-grid.ts";
import { type BuildingsFile, type OutlinesFile, TERRAIN } from "../src/world/map-file.ts";
import { readGeoTiff } from "./geotiff.ts";
import { pixelIn, toHeights } from "./heights.ts";
import { addRoofs, LOWEST_ROOF, meanError, median, placesIn, type Survey } from "./roofs.ts";
import { writeItems } from "./write.ts";

// `npm run buildings`: gives the outlines of `npm run map` the roofs that the DGT LiDAR measured.

/**
 * Outlines without a building: the LiDAR of 2024 finds no roof and the aerial photo of 2025 shows
 * only ground, a yard or paving. The human agreed on 2027-01-01. To bring one back, remove its line.
 */
const NO_BUILDING = new Set([
  "b-196,-188", // street
  "b-4,54", // yard
  "b-62,163", // paving
  "b-79,-190", // yard
  "b115,68", // paving
  "b207,122", // open ground
  "b32,-194", // ground
  "b55,-100", // ground
]);

const sheets = (kind: "MDT" | "MDS") =>
  ["154259", "154260"].map((sheet) => {
    const path = `data/raw/${kind}-50cm-${sheet}-06-2024_v01.tif`;
    if (!existsSync(path)) throw new Error(`${path} is missing. See task H2 in docs/en/02_PLAN.md`);
    return readGeoTiff(readFileSync(path));
  });
const ground = sheets("MDT");
const centimetres = toHeights(ground, TERRAIN); // the same as in terrain.bin
const survey: Survey = {
  ground: pixelIn(ground),
  surface: pixelIn(sheets("MDS")),
  drawn: createHeightAt({ ...TERRAIN, heights: Array.from(centimetres, (height) => height / 100) }),
};

const file = JSON.parse(readFileSync("data/outlines.json", "utf8")) as OutlinesFile;
for (const id of NO_BUILDING) {
  if (!file.buildings.some((b) => b.id === id)) throw new Error(`There is no outline ${id}`);
}
const outlines = file.buildings.filter(({ id }) => !NO_BUILDING.has(id));
const perOutline = outlines.map((outline) => addRoofs(outline, survey));
const buildings = perOutline.flat();
const result: BuildingsFile = {
  credit: `${file.credit}; roofs: Fonte: Direção-Geral do Território (DGT), adaptado`,
  licence: `${file.licence} and https://creativecommons.org/licenses/by/4.0/`,
  buildings,
};
writeItems("public/data/buildings.json", result, buildings);

const errors = perOutline.flatMap((parts) => {
  const measured = parts.filter((p) => !p.estimated);
  if (measured.length === 0) return [];
  const all = measured.map(({ footprint, roof }) => {
    const samples = placesIn(footprint.map(([x, z]) => ({ x, z })))
      .map(({ x, z }) => ({ x, z, height: survey.surface(x, z) }))
      .filter(({ x, z, height }) => height - survey.ground(x, z) > LOWEST_ROOF);
    return { error: meanError(roof, samples) * samples.length, count: samples.length };
  });
  return [all.reduce((s, a) => s + a.error, 0) / all.reduce((s, a) => s + a.count, 0)];
});
const count = (kind: string) => buildings.filter((b) => b.roof.kind === kind).length;
console.log(`${outlines.length} outlines, ${buildings.length} buildings.`);
console.log(`Roofs: ${count("flat")} flat, ${count("single")} single slope, ${count("gable")} gable.`);
console.log(`Mean error of the roofs of an outline, median: ${median(errors).toFixed(2)} m.`);
console.log(`Estimated height: ${buildings.filter((b) => b.estimated).map((b) => b.id).join("  ")}`);

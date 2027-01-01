import { readFileSync } from "node:fs";
import { createHeightAt } from "../src/world/height-grid.ts";
import { type BuildingsFile, type MissingFile, type OutlinesFile, TERRAIN } from "../src/world/map-file.ts";
import { NO_BUILDING } from "./decisions.ts";
import { pixelIn, toHeights } from "./heights.ts";
import { addRoofs, LOWEST_ROOF, meanError, median, placesIn, type Survey } from "./roofs.ts";
import { readSheets } from "./sheets.ts";
import { writeItems } from "./write.ts";

// `npm run buildings`: gives the outlines of `npm run map`, and the buildings that `npm run missing`
// added to them, the roofs that the DGT LiDAR measured.

const ground = readSheets("MDT");
const centimetres = toHeights(ground, TERRAIN); // the same as in terrain.bin
const survey: Survey = {
  ground: pixelIn(ground),
  surface: pixelIn(readSheets("MDS")),
  drawn: createHeightAt({ ...TERRAIN, heights: Array.from(centimetres, (height) => height / 100) }),
};

const file = JSON.parse(readFileSync("data/outlines.json", "utf8")) as OutlinesFile;
for (const id of NO_BUILDING) {
  if (!file.buildings.some((b) => b.id === id)) throw new Error(`There is no outline ${id}`);
}
const { roofs } = JSON.parse(readFileSync("data/missing.json", "utf8")) as MissingFile;
const outlines = [
  ...file.buildings.filter(({ id }) => !NO_BUILDING.has(id)),
  ...roofs.filter((roof) => roof.status === "added"),
];
const perOutline = outlines.map((outline) => addRoofs(outline, survey));
const buildings = perOutline.flat();
const result: BuildingsFile = {
  credit: `${file.credit}; roofs and missing buildings: Fonte: Direção-Geral do Território (DGT), adaptado`,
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

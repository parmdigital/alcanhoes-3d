import { readFileSync } from "node:fs";
import { AREA, type MissingFile, type MissingRoof, type OutlinesFile } from "../src/world/map-file.ts";
import { DOUBTFUL, IS_BUILDING, IS_PLANT, NO_BUILDING } from "./decisions.ts";
import { pixelIn } from "./heights.ts";
import { findMissingRoofs } from "./missing.ts";
import { readSheets } from "./sheets.ts";
import { writeItems } from "./write.ts";

// `npm run missing`: lists the roofs in the DGT LiDAR that are on no outline of `npm run map`.
// The ones that decisions.ts calls buildings go into the game with `npm run buildings`.

const file = JSON.parse(readFileSync("data/outlines.json", "utf8")) as OutlinesFile;
const known = file.buildings
  .filter(({ id }) => !NO_BUILDING.has(id))
  .map(({ footprint }) => footprint.map(([x, z]) => ({ x, z })));
const ground = pixelIn(readSheets("MDT"));
const found = findMissingRoofs(known, { ground, surface: pixelIn(readSheets("MDS")), drawn: ground }, AREA);

const decided = [...IS_BUILDING, ...DOUBTFUL, ...IS_PLANT];
for (const id of decided) {
  if (!found.some((roof) => roof.id === id)) throw new Error(`decisions.ts has ${id}, which is not found`);
}
const roofs = found
  .filter(({ id }) => !IS_PLANT.has(id))
  .map(({ id, squareMetres, height, footprint }): MissingRoof => {
    const status = IS_BUILDING.has(id) ? "added" : DOUBTFUL.has(id) ? "doubtful" : "small";
    if (status === "small" && squareMetres >= 30) throw new Error(`Look at ${id} on the photo first`);
    return { id, status, squareMetres, height, footprint };
  });
const result: MissingFile = {
  credit: "Fonte: Direção-Geral do Território (DGT), adaptado",
  licence: "https://creativecommons.org/licenses/by/4.0/",
  roofs,
};
writeItems("data/missing.json", result, roofs);

for (const status of ["added", "doubtful", "small"] as const) {
  const these = roofs.filter((roof) => roof.status === status);
  const total = these.reduce((sum, roof) => sum + roof.squareMetres, 0);
  console.log(`${status}: ${these.length} roofs, ${total} square metres.`);
}

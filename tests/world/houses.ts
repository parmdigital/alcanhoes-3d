import { readFileSync } from "node:fs";
import { CHURCH_BUILDING } from "../../src/world/church";
import type { BuildingsFile } from "../../src/world/map-file";

/** buildings.json without the church, which has its own file and tests. */
export function readHouses(): BuildingsFile {
  const file = JSON.parse(readFileSync("public/data/buildings.json", "utf8")) as BuildingsFile;
  return { ...file, buildings: file.buildings.filter(({ id }) => id !== CHURCH_BUILDING) };
}

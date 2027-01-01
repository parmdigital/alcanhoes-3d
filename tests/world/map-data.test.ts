import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { AREA, type BuildingsFile, type Corner, type RoadsFile } from "../../src/world/map-file";
import { isInArea } from "../../tools/geometry";
import { cleanOutline } from "../../tools/outline";

// The files that the game really loads. The downloads are not in Git, but these are.
const load = <T>(name: string): T => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8")) as T;
const { buildings, ...buildingsInfo } = load<BuildingsFile>("buildings");
const { roads, ...roadsInfo } = load<RoadsFile>("roads");
const points = (corners: readonly Corner[]) => corners.map(([x, z]) => ({ x, z }));

test("every building has its own id and a usable outline in the area", () => {
  expect(buildings).toHaveLength(291);
  expect(new Set(buildings.map((b) => b.id)).size).toBe(buildings.length);
  for (const { footprint } of buildings) {
    expect(cleanOutline(points(footprint))).toEqual(points(footprint));
    expect(isInArea(points(footprint), AREA)).toBe(true);
  }
});

test("every road stays in the area, and is connected to another one or to the edge", () => {
  expect(roads).toHaveLength(23);
  expect(new Set(roads.map((r) => r.id)).size).toBe(roads.length);
  for (const road of roads) {
    expect(road.points.length).toBeGreaterThanOrEqual(2);
    for (const [x, z] of road.points) expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(250);
    const elsewhere = new Set(roads.filter((r) => r !== road).flatMap((r) => r.points.map(String)));
    const connected = road.points.some(
      (p) => elsewhere.has(String(p)) || Math.abs(p[0]) === 250 || Math.abs(p[1]) === 250,
    );
    expect(connected, road.id).toBe(true);
  }
});

test("the credits that the licences ask for are in the files", () => {
  expect(roadsInfo.credit).toBe("© OpenStreetMap contributors");
  expect(buildingsInfo.credit).toBe("Microsoft Building Footprints");
});

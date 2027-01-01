import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { AREA, type BuildingsFile, type Corner, type OutlinesFile, type RoadsFile } from "../../src/world/map-file";
import { isInArea } from "../../tools/geometry";
import { cleanOutline } from "../../tools/outline";

// The files that the game really loads. The downloads are not in Git, but these are.
const load = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const { buildings: outlines } = load<OutlinesFile>("data/outlines.json");
const { buildings, ...buildingsInfo } = load<BuildingsFile>("public/data/buildings.json");
const { roads, ...roadsInfo } = load<RoadsFile>("public/data/roads.json");
const points = (corners: readonly Corner[]) => corners.map(([x, z]) => ({ x, z }));

test("every outline has its own id and is usable and in the area", () => {
  expect(outlines).toHaveLength(291);
  expect(new Set(outlines.map((b) => b.id)).size).toBe(outlines.length);
  for (const { footprint } of outlines) {
    expect(cleanOutline(points(footprint))).toEqual(points(footprint));
    expect(isInArea(points(footprint), AREA)).toBe(true);
  }
});

const area = (corners: readonly Corner[]): number =>
  Math.abs(
    corners.reduce((sum, a, i) => {
      const b = corners[(i + 1) % corners.length]!;
      return sum + (a[0] * b[1] - b[0] * a[1]) / 2;
    }, 0),
  );

test("the buildings of an outline cover it exactly, and only the 8 empty outlines have none", () => {
  expect(new Set(buildings.map((b) => b.id)).size).toBe(buildings.length);
  const empty: string[] = [];
  for (const { id, footprint } of outlines) {
    const parts = buildings.filter((b) => b.id === id || b.id.startsWith(`${id}/`));
    if (parts.length === 0) empty.push(id);
    else {
      const total = parts.reduce((sum, part) => sum + area(part.footprint), 0);
      // Corners are rounded to 1 cm, which changes the area a little.
      expect(Math.abs(total - area(footprint)), id).toBeLessThan(0.005 * area(footprint) + 0.1);
    }
  }
  expect(empty.sort()).toEqual(
    ["b-196,-188", "b-4,54", "b-62,163", "b-79,-190", "b115,68", "b207,122", "b32,-194", "b55,-100"].sort(),
  );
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
  expect(buildingsInfo.credit).toContain("Microsoft Building Footprints");
  expect(buildingsInfo.credit).toContain("Fonte: Direção-Geral do Território (DGT)");
});

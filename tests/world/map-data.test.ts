import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { AREA, type BuildingsFile, type Corner, type MissingFile, type OutlinesFile, type RoadsFile } from "../../src/world/map-file";
import { distanceBetween, isInArea } from "../../tools/geometry";
import { cleanOutline } from "../../tools/outline";

// The files that the game really loads. The downloads are not in Git, but these are.
const load = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const { buildings: outlines } = load<OutlinesFile>("data/outlines.json");
const { roofs: missing, ...missingInfo } = load<MissingFile>("data/missing.json");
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

const isInside = ([x, z]: Corner, outline: readonly Corner[]): boolean =>
  outline.filter((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return a[1] > z !== b[1] > z && x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
  }).length % 2 === 1;

test("only the missing roofs that were checked on the photo are in the game", () => {
  expect(new Set(missing.map((m) => m.id)).size).toBe(missing.length);
  const inGame = new Set(buildings.map((b) => b.id.split("/")[0]!).filter((id) => id.startsWith("m")));
  const added = missing.filter((m) => m.status === "added");
  expect([...inGame].sort()).toEqual(added.map((m) => m.id).sort());
  expect(added).toHaveLength(40);
  for (const { id, footprint, squareMetres } of added) {
    expect(squareMetres).toBeGreaterThanOrEqual(30);
    const total = buildings
      .filter((b) => b.id.split("/")[0] === id)
      .reduce((sum, part) => sum + area(part.footprint), 0);
    expect(Math.abs(total - area(footprint)), id).toBeLessThan(0.005 * area(footprint) + 0.1);
  }
});

test("an added building is not on top of another one, nor in the middle of a road", () => {
  const added = missing.filter((m) => m.status === "added");
  for (const { id, footprint } of added) {
    const others = buildings.filter((b) => b.id.split("/")[0] !== id);
    let places = 0;
    let shared = 0;
    const xs = footprint.map((c) => c[0]);
    const zs = footprint.map((c) => c[1]);
    for (let x = Math.min(...xs) + 0.1; x < Math.max(...xs); x += 0.3) {
      for (let z = Math.min(...zs) + 0.1; z < Math.max(...zs); z += 0.3) {
        if (!isInside([x, z], footprint)) continue;
        places++;
        if (others.some((b) => isInside([x, z], b.footprint))) shared++;
      }
    }
    // Walls of neighbours can overlap by a few centimetres.
    expect(shared / places, id).toBeLessThan(0.1);
    // A person has a radius of 0.35 m, and must be able to walk along the middle.
    for (const road of roads) {
      expect(distanceBetween(points(road.points), points(footprint)), `${id} ${road.id}`).toBeGreaterThan(0.5);
    }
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
  expect(buildingsInfo.credit).toContain("Microsoft Building Footprints");
  expect(missingInfo.credit).toContain("Fonte: Direção-Geral do Território (DGT)");
  expect(buildingsInfo.credit).toContain("Fonte: Direção-Geral do Território (DGT)");
});

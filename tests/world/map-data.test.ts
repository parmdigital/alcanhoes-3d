import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { AREA, type BuildingsFile, type Corner, type MissingFile, type OutlinesFile, type RoadsFile } from "../../src/world/map-file";
import { distanceBetween, isInArea } from "../../tools/geometry";
import type { RoadCorrectionsFile } from "../../tools/corrections";
import { cleanOutline } from "../../tools/outline";

// The files that the game really loads. The downloads are not in Git, but these are.
const load = <T>(path: string): T => JSON.parse(readFileSync(path, "utf8")) as T;
const { buildings: outlines } = load<OutlinesFile>("data/outlines.json");
const { roofs: missing, ...missingInfo } = load<MissingFile>("data/missing.json");
const { buildings, ...buildingsInfo } = load<BuildingsFile>("public/data/buildings.json");
const { roads, ...roadsInfo } = load<RoadsFile>("public/data/roads.json");
const { roads: corrections } = load<RoadCorrectionsFile>("data/road-corrections.json");
const points = (corners: readonly Corner[]) => corners.map(([x, z]) => ({ x, z }));

test("every outline has its own id and is usable and in the area", () => {
  expect(outlines).toHaveLength(291);
  expect(new Set(outlines.map((b) => b.id)).size).toBe(outlines.length);
  for (const { footprint } of outlines) {
    expect(cleanOutline(points(footprint))).toEqual(points(footprint));
    expect(isInArea(points(footprint), AREA)).toBe(true);
  }
});

const isInside = ([x, z]: Corner, outline: readonly Corner[]): boolean =>
  outline.filter((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return a[1] > z !== b[1] > z && x < a[0] + ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]);
  }).length % 2 === 1;

/** From a place to the nearest edge of a road, negative on the road. */
const fromRoad = ([x, z]: Corner): number =>
  Math.min(...roads.map((road) => distanceBetween(points(road.points), [{ x, z }, { x, z }]) - road.width / 2));

test("the buildings of an outline cover it, except on the roads, and only the 8 empty outlines have none", () => {
  expect(new Set(buildings.map((b) => b.id)).size).toBe(buildings.length);
  const empty: string[] = [];
  const open = new Map<string, number>();
  for (const { id, footprint } of [...outlines, ...missing.filter((m) => m.status === "added")]) {
    const parts = buildings.filter((b) => b.id === id || b.id.startsWith(`${id}/`));
    if (parts.length === 0) {
      empty.push(id);
      continue;
    }
    const xs = footprint.map((c) => c[0]);
    const zs = footprint.map((c) => c[1]);
    for (let x = Math.min(...xs) + 0.21; x < Math.max(...xs); x += 0.5) {
      for (let z = Math.min(...zs) + 0.21; z < Math.max(...zs); z += 0.5) {
        const inParts = parts.filter((part) => isInside([x, z], part.footprint)).length;
        const isOutside = !isInside([x, z], footprint);
        if (isOutside && inParts > 0) {
          // Only because corners are rounded to 1 cm.
          const metres = distanceBetween([{ x, z }, { x, z }], points(footprint));
          expect(metres, `${id} grew at ${x}, ${z}`).toBeLessThan(0.02);
        }
        if (!isOutside && inParts !== 1 && fromRoad([x, z]) > 0.2) open.set(id, (open.get(id) ?? 0) + 0.25);
      }
    }
  }
  expect(empty.sort()).toEqual(
    ["b-196,-188", "b-4,54", "b-62,163", "b-79,-190", "b115,68", "b207,122", "b32,-194", "b55,-100"].sort(),
  );
  // Corners of a yard on the other side of a road, without a roof. In square metres.
  expect([...open].filter(([, squareMetres]) => squareMetres > 0.5).map(([id]) => id)).toEqual(["b-167,-138", "b-7,-84"]);
  expect(Math.max(...open.values())).toBeLessThan(4);
});

test("no building is on a road", () => {
  const problems: string[] = [];
  for (const road of roads) {
    for (const { id, footprint } of buildings) {
      if (distanceBetween(points(road.points), points(footprint)) < road.width / 2) problems.push(`${id} ${road.id}`);
    }
  }
  expect(problems).toEqual([]);
});

test("the roads are the measured ones, and a car fits on all of them except Beco do Forno", () => {
  expect(corrections).toHaveLength(23);
  for (const { id, was, width, points: line } of corrections) {
    const road = roads.find((r) => r.id === id)!;
    expect(road).toMatchObject({ width, points: line });
    expect(road.estimated).not.toContain("width");
    // Nothing is far from where the map had it, apart from a road that was not joined to the others.
    for (const [x, z] of line) expect(distanceBetween(points(was), [{ x, z }, { x, z }]), id).toBeLessThan(6.5);
  }
  expect(roads.filter((r) => r.width < 2.5).map((r) => r.name)).toEqual(["Beco do Forno"]);
});

test("all the roads are joined", () => {
  const reached = new Set([roads[0]!]);
  for (const road of reached) {
    const here = new Set(road.points.map(String));
    for (const other of roads) if (other.points.some((p) => here.has(String(p)))) reached.add(other);
  }
  expect(roads.filter((r) => !reached.has(r)).map((r) => r.id)).toEqual([]);
});

test("only the missing roofs that were checked on the photo are in the game", () => {
  expect(new Set(missing.map((m) => m.id)).size).toBe(missing.length);
  const inGame = new Set(buildings.map((b) => b.id.split("/")[0]!).filter((id) => id.startsWith("m")));
  const added = missing.filter((m) => m.status === "added");
  expect([...inGame].sort()).toEqual(added.map((m) => m.id).sort());
  expect(added).toHaveLength(40);
  for (const { squareMetres } of added) expect(squareMetres).toBeGreaterThanOrEqual(30);
});

test("an added building is not on top of another one", () => {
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
  expect(roadsInfo.credit).toContain("© OpenStreetMap contributors");
  expect(roadsInfo.credit).toContain("Fonte: Direção-Geral do Território (DGT)");
  expect(buildingsInfo.credit).toContain("Microsoft Building Footprints");
  expect(missingInfo.credit).toContain("Fonte: Direção-Geral do Território (DGT)");
  expect(buildingsInfo.credit).toContain("Fonte: Direção-Geral do Território (DGT)");
});

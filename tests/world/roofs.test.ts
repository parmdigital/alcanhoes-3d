import * as THREE from "three";
import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { drawBuildings } from "../../src/world/buildings";
import { cutOutline } from "../../src/world/cut";
import type { Corner } from "../../src/world/map-file";
import { roofHeight } from "../../src/world/roofs";
import { addRoofs, type Survey } from "../../tools/roofs";

const points = (corners: readonly Corner[]): Point[] => corners.map(([x, z]) => ({ x, z }));
const area = (shape: readonly Point[]): number =>
  shape.reduce((sum, a, i) => {
    const b = shape[(i + 1) % shape.length]!;
    return sum + (a.x * b.z - b.x * a.z) / 2;
  }, 0);

const BOX = [[0, 0], [20, 0], [20, 10], [0, 10]] as const;
const COMB = [[0, 0], [10, 0], [10, 9], [7, 9], [7, 3], [3, 3], [3, 9], [0, 9]] as const;

test("a cut gives both sides, and a shape with dents can give more pieces", () => {
  const halves = cutOutline(points(BOX), (p) => p.x - 5);
  expect(halves.map(area).sort((a, b) => a - b)).toEqual([50, 150]);
  // Below the line there is one bar, and above it there are two teeth.
  const pieces = cutOutline(points(COMB), (p) => p.z - 6);
  expect(pieces.map(area).sort((a, b) => a - b)).toEqual([9, 9, 48]);
  // In the other direction around the shape too.
  const back = cutOutline(points(COMB).reverse(), (p) => p.z - 6);
  expect(back.map(area).sort((a, b) => b - a)).toEqual([-9, -9, -48]);
  expect(cutOutline(points(BOX), (p) => p.x + 5)).toEqual([points(BOX)]);
});

/** Level ground at 50 m, and a surface made for the test. */
const survey = (surface: Survey["surface"]): Survey => ({ ground: () => 50, drawn: () => 50, surface });
const roofsOf = (footprint: readonly Corner[], surface: Survey["surface"]) =>
  addRoofs({ id: "a", footprint }, survey(surface));

test.each([
  ["flat", () => 54],
  ["single", (x: number) => 54 + 0.2 * x],
  ["gable", (_x: number, z: number) => 57 - 0.4 * Math.abs(z - 5)],
] as const)("a %s roof is found", (kind, surface) => {
  const buildings = roofsOf(BOX, surface);
  expect(buildings).toHaveLength(1);
  expect(buildings[0]).toMatchObject({ id: "a", footprint: BOX, roof: { kind } });
  expect(buildings[0]!.estimated).toBeUndefined();
  for (const [x, z] of [[1, 1], [19, 2], [10, 5], [3, 9]] as const) {
    expect(Math.abs(roofHeight(buildings[0]!.roof, { x, z }) - surface(x, z))).toBeLessThan(0.1);
  }
});

test("a tree over a part of the roof does not lift it", () => {
  const [building] = roofsOf(BOX, (x, z) => (x < 3 && z < 5 ? 62 : 54));
  expect(Math.abs(roofHeight(building!.roof, { x: 12, z: 5 }) - 54)).toBeLessThan(0.1);
  const [sloping] = roofsOf(BOX, (x, z) => (x > 17 && z < 5 ? 62 : 54 + 0.2 * x));
  for (const x of [1, 10, 19]) {
    expect(Math.abs(roofHeight(sloping!.roof, { x, z: 8 }) - 54 - 0.2 * x)).toBeLessThan(0.1);
  }
});

test("two houses in one outline become two buildings", () => {
  const buildings = roofsOf(BOX, (x) => (x < 8 ? 54 : 58));
  expect(buildings.map((b) => b.id)).toEqual(["a/1", "a/2"]);
  const heights = buildings.map((b) => b.roof.altitude).sort();
  expect(heights).toEqual([54, 58]);
  expect(buildings.reduce((sum, b) => sum + Math.abs(area(points(b.footprint))), 0)).toBeCloseTo(200);
});

test("without a roof in the LiDAR the height is a usual one, and says so", () => {
  expect(roofsOf(BOX, () => 50.1)).toEqual([
    { id: "a", footprint: BOX, roof: { kind: "flat", altitude: 53.8, at: [0, 0], fall: [0, 0] }, estimated: true },
  ]);
});

test("on a steep slope the roof stays above the ground", () => {
  const ground = (x: number): number => 50 + 0.5 * x;
  const [building] = addRoofs({ id: "a", footprint: BOX }, { ground, drawn: ground, surface: (x) => Math.max(53, ground(x) + 0.2) });
  for (const x of [0, 10, 20]) {
    expect(roofHeight(building!.roof, { x, z: 5 })).toBeGreaterThan(ground(x) + 1);
  }
});

test("past the edge of the area, where the ground is invented, no building is buried", () => {
  const [building] = addRoofs(
    { id: "a", footprint: BOX },
    { ground: () => 50, surface: () => 54, drawn: () => 60 },
  );
  expect(roofHeight(building!.roof, { x: 5, z: 5 })).toBeCloseTo(61.2);
});

test.each([["a box", BOX], ["a comb", COMB]])("the gable of %s is closed on all sides", (_name, corners) => {
  const footprint = points(corners);
  const roof = { kind: "gable", altitude: 57, at: [0, 5], fall: [0, 0.4] } as const;
  const mesh = drawBuildings([{ collider: { id: "a", footprint, bottom: 49, top: 57 }, roof }]);
  const position = mesh.geometry.getAttribute("position");
  // The space inside a closed shape can be added up from its triangles. A hole or a triangle that
  // faces the wrong way gives another number. The floor is missing, so heights count from there.
  let volume = 0;
  for (let i = 0; i < position.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((n) => new THREE.Vector3().fromBufferAttribute(position, i + n).setY(position.getY(i + n) - 49));
    volume += a!.dot(b!.cross(c!)) / 6;
  }
  let expected = 0;
  for (let x = 0.05; x < 20; x += 0.1) {
    for (let z = 0.05; z < 10; z += 0.1) {
      const isIn = corners === BOX || (x < 10 && z < 9 && (z < 3 || x < 3 || x > 7));
      if (isIn) expected += (roofHeight(roof, { x, z }) - 49) * 0.01;
    }
  }
  expect(Math.abs(volume - expected)).toBeLessThan(expected * 0.01);
});

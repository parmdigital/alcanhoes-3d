import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { findMissingRoofs } from "../../tools/missing";

const AREA = { minX: -30, maxX: 30, minZ: -30, maxZ: 30 };
type Shape = (x: number, z: number) => boolean;

/** Level ground at 50 m, with something 4 m high where the shape is. */
const find = (shape: Shape, { known = [], height = () => 4 }: { known?: Point[][]; height?: (x: number, z: number) => number } = {}) => {
  const surface = (x: number, z: number): number => 50 + (shape(x, z) ? height(x, z) : 0);
  return findMissingRoofs(known, { ground: () => 50, drawn: () => 50, surface }, AREA);
};

const box = (x1: number, z1: number, x2: number, z2: number): Shape => (x, z) =>
  x > x1 && x < x2 && z > z1 && z < z2;
/** The same shape, turned around the centre. */
const turned = (shape: Shape, degrees: number): Shape => {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  return (x, z) => shape(x * cos + z * sin, z * cos - x * sin);
};

const isInside = (p: Point, outline: readonly (readonly [number, number])[]): boolean =>
  outline.filter(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length]!;
    return az > p.z !== bz > p.z && p.x < ax + ((bx - ax) * (p.z - az)) / (bz - az);
  }).length % 2 === 1;

/** Square metres that are only in the shape or only in the outline. */
function difference(shape: Shape, outline: readonly (readonly [number, number])[]): number {
  let count = 0;
  for (let x = -29.9; x < 30; x += 0.2) {
    for (let z = -29.9; z < 30; z += 0.2) if (shape(x, z) !== isInside({ x, z }, outline)) count++;
  }
  return count * 0.04;
}

test.each([0, 20, 45, 70])("a house that is turned by %i degrees becomes a rectangle", (degrees) => {
  const shape = turned(box(-6, -4, 6, 4), degrees);
  const [house, ...others] = find(shape);
  expect(others).toEqual([]);
  expect(house).toMatchObject({ id: "m0,0", height: 4 });
  expect(house!.footprint).toHaveLength(4);
  expect(difference(shape, house!.footprint)).toBeLessThan(10); // 96 square metres, and 40 m of wall
  expect(Math.abs(house!.squareMetres - 96)).toBeLessThan(6);
});

test.each([0, 30])("a house with a corner missing, turned by %i degrees, keeps its shape", (degrees) => {
  const shape = turned((x, z) => box(-8, -6, 8, 6)(x, z) && !box(0, 0, 9, 9)(x, z), degrees);
  const [house] = find(shape);
  expect(house!.footprint.length).toBeGreaterThanOrEqual(6);
  expect(house!.footprint.length).toBeLessThanOrEqual(8);
  expect(difference(shape, house!.footprint)).toBeLessThan(15); // half a cell along 56 m of wall
});

test("a roof that slopes is found, and a tree is not", () => {
  expect(find(box(-5, -5, 5, 5), { height: (x) => 4 + 0.5 * x })).toHaveLength(1);
  expect(find(box(-5, -5, 5, 5), { height: (x, z) => 5 + Math.sin(x * 97) * Math.cos(z * 61) })).toEqual([]);
});

test("walls, low things and very small roofs are left out", () => {
  expect(find(box(-10, 0, 10, 1.5))).toEqual([]);
  expect(find(box(-5, -5, 5, 5), { height: () => 1.5 })).toEqual([]);
  expect(find(box(0, 0, 2.5, 2.5))).toEqual([]);
});

test("a building that is on the map is not found, but the one next to it is", () => {
  const known = [[{ x: -10, z: -5 }, { x: 0, z: -5 }, { x: 0, z: 5 }, { x: -10, z: 5 }]];
  const houses = find(box(-10, -5, 8, 5), { known });
  expect(houses.map((h) => h.id)).toEqual(["m4,0"]);
  expect(find(box(-10, -5, 0, 5), { known })).toEqual([]);
});

test("the largest roof comes first, and a yard in the middle does not matter", () => {
  const ring: Shape = (x, z) => box(-15, -15, 5, 5)(x, z) && !box(-12, -12, -5, -5)(x, z) && !box(-1, -1, 6, 6)(x, z);
  const houses = find((x, z) => ring(x, z) || box(15, 15, 22, 22)(x, z));
  expect(houses.map((h) => h.id)).toEqual(["m-5,-5", "m19,19"]);
  // The outer walls: a large square without one corner.
  expect(houses[0]!.footprint.length).toBeGreaterThanOrEqual(6);
  expect(Math.min(...houses[0]!.footprint.map(([x]) => x))).toBeCloseTo(-15, 0);
});

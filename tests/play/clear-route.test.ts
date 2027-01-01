import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Bounds, Collider, Point } from "../../src/contracts/world";
import { CAR, createNearby, type Placed } from "../../src/play/car-body";
import { touchedPlaces } from "../../src/play/clear-route";
import { keepInLane } from "../../src/play/lane";
import { readTerrain } from "../../src/world/terrain";
import { createVillage } from "../../src/world/village";

const BOUNDS: Bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };
const EAST = Math.PI / 2;

const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => ({ x, z }));
const box = (x1: number, z1: number, x2: number, z2: number): Collider => ({
  id: `${x1},${z1}`,
  footprint: points([x1, z1], [x2, z1], [x2, z2], [x1, z2]),
  bottom: 0,
  top: 3,
});
const look = (route: readonly Point[], ...walls: Collider[]): Placed[] =>
  touchedPlaces(route, createNearby(walls), BOUNDS);

/** Metres from the middle of the car to this place, to the front. Negative is behind. */
const ahead = ({ x, z, heading }: Placed, p: Point): number =>
  (p.x - x) * Math.sin(heading) - (p.z - z) * Math.cos(heading);

const straight = points([0, 0], [30, 0]);
const bend = points([0, 0], [10, 0], [10, 20]);

test("a straight road with walls beside it is clear", () => {
  expect(look(straight)).toEqual([]);
  expect(look(straight, box(-5, -2, 40, -0.9), box(-5, 0.9, 40, 2))).toEqual([]);
  expect(look(straight, box(-5, -2, 40, -0.7))).toHaveLength(1); // 10 cm inside the car
});

test("a wall across the road is one place, the first where the car touches it", () => {
  const places = look(straight, box(15, -3, 15.1, 3));
  expect(places).toHaveLength(1);
  const { x, z, heading } = places[0]!;
  expect(x + CAR.length / 2).toBeGreaterThan(15);
  expect(x + CAR.length / 2).toBeLessThanOrEqual(15.25);
  expect(z).toBe(0);
  expect(heading).toBeCloseTo(EAST, 9);
});

test("two walls with free road between them are two places", () => {
  expect(look(straight, box(8, -3, 8.1, 3), box(20, 0.5, 21, 3))).toHaveLength(2);
});

test("in a bend, a wall that only the front touches", () => {
  const wall = box(11.5, 0.3, 11.6, 1.2);
  const places = look(bend, wall);
  expect(places).toHaveLength(1);
  expect(ahead(places[0]!, { x: 11.5, z: 0.7 })).toBeGreaterThan(CAR.width / 2);
  // Without the bend, neither part of the route touches it.
  expect(look(points([10, 3], [10, 20]), wall)).toEqual([]);
  expect(look(points([0, 0], [9, 0]), wall)).toEqual([]);
});

test("in a bend, a wall that only the back touches", () => {
  const wall = box(8.5, -1.4, 9.3, -1.2);
  const places = look(bend, wall);
  expect(places).toHaveLength(1);
  expect(ahead(places[0]!, { x: 8.9, z: -1.3 })).toBeLessThan(-CAR.width / 2);
  expect(look(straight, wall)).toEqual([]);
  expect(look(points([10, 3], [10, 20]), wall)).toEqual([]);
});

test("both ends of the route count", () => {
  expect(look(straight, box(-1.95, -1, -1.8, 1))).toMatchObject([{ x: 0, z: 0 }]);
  expect(look(straight, box(31.85, -1, 31.95, 1))).toMatchObject([{ x: 30, z: 0 }]);
});

test("the edge of the village counts", () => {
  expect(look(points([0, 0], [98, 0]))).toEqual([]);
  expect(look(points([0, 0], [99, 0]))).toHaveLength(1);
});

test("a house all around the car counts, although it touches no wall", () => {
  expect(look(points([-5, 0], [5, 0]), box(-20, -20, 20, 20))).toHaveLength(1);
});

test("a route with one point is a car that stands still, and no point is no car", () => {
  const house = box(1, -3, 5, 3);
  expect(look(points([0, 0]), house)).toEqual([]); // it looks to the north
  expect(look(points([0.5, 0]), house)).toEqual([{ x: 0.5, z: 0, heading: 0 }]);
  expect(look([], house)).toEqual([]);
});

const load = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
const village = createVillage(
  { roads: load("roads"), buildings: load("buildings"), walls: load("walls"), trees: load("trees") },
  readTerrain(new Uint8Array(readFileSync("public/data/terrain.bin")).buffer),
);

test("the places in the real village where a car in its lane does not fit", () => {
  const nearby = createNearby(village.colliders);
  const { minX, maxX, minZ, maxZ } = village.bounds;
  const found: string[] = [];
  for (const { id, name, points } of village.roads) {
    for (const [way, line] of [
      ["there", points],
      ["back", [...points].reverse()],
    ] as const) {
      const route = keepInLane(line, village.roads, CAR.width);
      for (const { x, z } of touchedPlaces(route, nearby, village.bounds)) {
        // Many roads go on outside the village, so a car at their end is over the edge.
        if (Math.min(x - minX, maxX - x, z - minZ, maxZ - z) < CAR.length) continue;
        found.push(`${name ?? id}, ${way}: ${Math.round(x)}, ${Math.round(z)}`);
      }
    }
  }
  // If this changes, a road, a wall or a tree has moved. Fewer is better.
  expect(found).toEqual([
    "Rua de Santa Marta, back: -42, -23",
    "Rua Primeiro de Dezembro, there: -147, -147",
  ]);
});

import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Point, Road } from "../../src/contracts/world";
import { createRoutes } from "../../src/play/routes";
import type { RoadsFile } from "../../src/world/map-file";

const at = (x: number, z: number): Point => ({ x, z });
const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => at(x, z));
const road = (...pairs: [number, number][]): Road => ({
  id: JSON.stringify(pairs),
  surface: "road",
  width: 5,
  points: points(...pairs),
});

test("one road is followed in both directions, from the nearest points", () => {
  const routes = createRoutes([road([0, 0], [10, 0], [20, 5], [30, 5])]);
  expect(routes.between(at(9, 3), at(40, 9))).toEqual(points([10, 0], [20, 5], [30, 5]));
  expect(routes.between(at(40, 9), at(9, 3))).toEqual(points([30, 5], [20, 5], [10, 0]));
});

test("a road can be joined in the middle of another", () => {
  const routes = createRoutes([road([0, 0], [10, 0], [20, 0]), road([10, 0], [10, 10])]);
  expect(routes.between(at(20, 0), at(10, 10))).toEqual(points([20, 0], [10, 0], [10, 10]));
});

test("the shorter way wins, even with more points", () => {
  const long = road([0, 0], [10, 50], [20, 0]);
  const short = road([0, 0], [5, 1], [10, 0], [15, 1], [20, 0]);
  for (const roads of [[long, short], [short, long]]) {
    expect(createRoutes(roads).between(at(0, 0), at(20, 0))).toEqual(short.points);
  }
});

test("a loop is followed the short way round", () => {
  const loop = road([0, 0], [10, 0], [10, 10], [0, 10], [0, 0]);
  const routes = createRoutes([loop]);
  expect(routes.between(at(10, 0), at(0, 10))).toHaveLength(3);
  expect(routes.between(at(0, 0), at(0, 10))).toEqual(points([0, 0], [0, 10]));
});

test("a crossing without a shared point does not join the roads", () => {
  const routes = createRoutes([road([-10, 0], [10, 0]), road([0, -10], [0, 10])]);
  expect(routes.between(at(-10, 0), at(0, 10))).toBeUndefined();
});

test("separate groups of roads are not connected, but each one works", () => {
  const routes = createRoutes([road([0, 0], [10, 0]), road([10.01, 0], [20, 0])]);
  expect(routes.between(at(0, 0), at(20, 0))).toBeUndefined();
  expect(routes.between(at(20, 0), at(10.01, 0))).toEqual(points([20, 0], [10.01, 0]));
});

test("the same start and end is a single point", () => {
  const routes = createRoutes([road([0, 0], [10, 0])]);
  expect(routes.between(at(1, 1), at(1, 1))).toEqual(points([0, 0]));
});

test("without roads there is no route", () => {
  expect(createRoutes([]).between(at(0, 0), at(1, 1))).toBeUndefined();
});

test("the roads do not change, and the same question gives the same answer", () => {
  const roads = [road([0, 0], [10, 0], [10, 10]), road([0, 0], [0, 10], [10, 10])];
  const copy = structuredClone(roads);
  const routes = createRoutes(roads);
  const first = routes.between(at(0, 0), at(10, 10))!; // both ways are equally long
  const expected = structuredClone(first);
  first.pop(); // changing an answer must not change the next one
  expect(routes.between(at(0, 0), at(10, 10))).toEqual(expected);
  expect(createRoutes(roads).between(at(0, 0), at(10, 10))).toEqual(expected);
  expect(roads).toEqual(copy);
});

test("on the real roads, each step of a route follows a piece of a road", () => {
  const file = JSON.parse(readFileSync("public/data/roads.json", "utf8")) as RoadsFile;
  const roads: Road[] = file.roads.map((data) => ({ ...data, points: data.points.map(([x, z]) => at(x, z)) }));
  const key = (a: Point, b: Point) => `${a.x},${a.z} ${b.x},${b.z}`;
  const pieces = new Set<string>();
  for (const { points: line } of roads) {
    for (const [i, b] of line.entries()) {
      const a = line[i - 1];
      if (a) pieces.add(key(a, b)).add(key(b, a));
    }
  }

  const routes = createRoutes(roads);
  const ends = roads.flatMap(({ points: line }) => [line[0]!, line.at(-1)!]);
  let found = 0;
  for (const from of ends) {
    for (const to of ends) {
      const route = routes.between(from, to);
      if (!route) continue;
      found++;
      expect(route[0]).toEqual(from);
      expect(route.at(-1)).toEqual(to);
      for (const [i, b] of route.entries()) {
        const a = route[i - 1];
        if (a) expect(pieces.has(key(a, b)), key(a, b)).toBe(true);
      }
    }
  }
  expect(found).toBeGreaterThan(ends.length); // more than each place with itself
});

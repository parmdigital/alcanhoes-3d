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

test("one road is followed in both directions, from the nearest places", () => {
  const routes = createRoutes([road([0, 0], [10, 0], [20, 5], [30, 5])]);
  expect(routes.between(at(9, 3), at(40, 9))).toEqual(points([9, 0], [10, 0], [20, 5], [30, 5]));
  expect(routes.between(at(40, 9), at(9, 3))).toEqual(points([30, 5], [20, 5], [10, 0], [9, 0]));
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
  expect(routes.between(at(1, 1), at(1, 1))).toEqual(points([1, 0]));
  expect(routes.between(at(-5, 1), at(-9, 0))).toEqual(points([0, 0]));
});

test("a route can start and end in the middle of a long straight road", () => {
  const routes = createRoutes([road([0, 0], [200, 0], [200, 200])]);
  expect(routes.between(at(80, 4), at(203, 120))).toEqual(points([80, 0], [200, 0], [200, 120]));
});

test("two places on the same piece of road give a direct route, in both directions", () => {
  const routes = createRoutes([road([0, 0], [200, 0]), road([0, 0], [0, 50]), road([200, 0], [200, 50])]);
  expect(routes.between(at(60, 2), at(150, -2))).toEqual(points([60, 0], [150, 0]));
  expect(routes.between(at(150, -2), at(60, 2))).toEqual(points([150, 0], [60, 0]));
});

test("a place nearest to an end starts there, without repeating the point", () => {
  const routes = createRoutes([road([0, 0], [10, 0]), road([10, 0], [10, 10])]);
  expect(routes.between(at(-7, 3), at(14, 13))).toEqual(points([0, 0], [10, 0], [10, 10]));
  // At the junction, where both roads are equally near.
  expect(routes.between(at(13, -3), at(10, 8))).toEqual(points([10, 0], [10, 8]));
  expect(routes.between(at(10, 8), at(13, -3))).toEqual(points([10, 8], [10, 0]));
});

test("from the middle, the shorter way can go back first", () => {
  // The end is to the east, but going on east is a long way round.
  const routes = createRoutes([
    road([0, 0], [100, 0], [100, 300], [50, 300], [50, 20]),
    road([0, 0], [0, 20], [50, 20]),
  ]);
  expect(routes.between(at(40, -1), at(50, 21))).toEqual(
    points([40, 0], [0, 0], [0, 20], [50, 20], [50, 21]),
  );
});

test("a loop is followed the short way round from the middle of a side", () => {
  const routes = createRoutes([road([0, 0], [10, 0], [10, 10], [0, 10], [0, 0])]);
  expect(routes.between(at(2, 0), at(0, 7))).toEqual(points([2, 0], [0, 0], [0, 7]));
  expect(routes.between(at(8, 0), at(6, 10))).toEqual(points([8, 0], [10, 0], [10, 10], [6, 10]));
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
  // Many roads end at the same junction. Each place counts once, so no pair is checked twice.
  const all = roads.flatMap(({ points: line }) => [line[0]!, line.at(-1)!]);
  const ends = [...new Map(all.map((end) => [`${end.x},${end.z}`, end])).values()];
  // Thousands of calls to `expect` made this test slow, so write down what is wrong and look once.
  const wrong: string[] = [];
  const isSame = (a: Point | undefined, b: Point) => a?.x === b.x && a.z === b.z;
  let found = 0;
  for (const [i, one] of ends.entries()) {
    for (const [j, other] of ends.slice(0, i + 1).entries()) {
      // Every pair once: half of them one way, and the other half the other way.
      const [from, to] = (i + j) % 2 === 0 ? [one, other] : [other, one];
      const route = routes.between(from, to);
      if (!route) continue;
      found++;
      if (!isSame(route[0], from) || !isSame(route.at(-1), to)) wrong.push(`ends of ${key(from, to)}`);
      for (const [i, b] of route.entries()) {
        const a = route[i - 1];
        if (a && !pieces.has(key(a, b))) wrong.push(`step ${key(a, b)}`);
      }
    }
  }
  expect(wrong).toEqual([]);
  expect(found).toBeGreaterThan(ends.length); // more than each place with itself
});

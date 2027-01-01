import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { createRoutes } from "../../src/play/routes";
import { keepRight } from "../../src/play/side";
import type { RoadsFile } from "../../src/world/map-file";

const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => ({ x, z }));

function expectRoute(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length);
  for (const [i, { x, z }] of expected.entries()) {
    expect(actual[i]!.x).toBeCloseTo(x, 9);
    expect(actual[i]!.z).toBeCloseTo(z, 9);
  }
}

/** Metres from a place to the nearest place on a route. */
function away(place: Point, route: readonly Point[]): number {
  return Math.min(
    ...route.slice(1).map((b, i) => {
      const a = route[i]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const along = ((place.x - a.x) * dx + (place.z - a.z) * dz) / (dx * dx + dz * dz || 1);
      const t = Math.min(Math.max(along, 0), 1);
      return Math.hypot(place.x - a.x - t * dx, place.z - a.z - t * dz);
    }),
  );
}

test("in the four directions, the whole route moves to the right", () => {
  const from: [number, number] = [5, 5];
  expectRoute(keepRight(points(from, [5, -5]), 2), points([7, 5], [7, -5])); // north: to the east
  expectRoute(keepRight(points(from, [15, 5]), 2), points([5, 7], [15, 7])); // east: to the south
  expectRoute(keepRight(points(from, [5, 15]), 2), points([3, 5], [3, 15])); // south: to the west
  expectRoute(keepRight(points(from, [-5, 5]), 2), points([5, 3], [-5, 3])); // west: to the north
});

test("a point in the middle of a straight road changes nothing", () => {
  expectRoute(keepRight(points([0, 0], [4, 0], [9, 0]), 1), points([0, 1], [4, 1], [9, 1]));
});

test("in a bend the two lines meet in one corner", () => {
  const right = points([0, 0], [10, 0], [10, 10]);
  expectRoute(keepRight(right, 2), points([0, 2], [8, 2], [8, 10]));
  const left = points([0, 0], [10, 0], [10, -10]);
  expectRoute(keepRight(left, 2), points([0, 2], [12, 2], [12, -10]));
});

test("a route and its way back are on opposite sides", () => {
  const there = points([0, 0], [10, 0], [10, 10]);
  const back = keepRight([...there].reverse(), 2).reverse();
  expectRoute(back, points([0, -2], [12, -2], [12, 10]));
});

test("a corner of any size stays near, and both straight parts stay parallel", () => {
  for (let degrees = -180; degrees <= 180; degrees += 1) {
    const turn = (degrees * Math.PI) / 180;
    const route = points([-50, 0], [0, 0], [50 * Math.cos(turn), 50 * Math.sin(turn)]);
    const moved = keepRight(route, 1.5);
    const corners = moved.slice(1, -1);
    expect(corners.length).toBe(Math.abs(degrees) > 120 ? 2 : 1);
    for (const { x, z } of corners) expect(Math.hypot(x, z)).toBeLessThanOrEqual(3 + 1e-9);

    // South of the way east, and the same distance to the right of the other part.
    expect(moved[0]!.z).toBeCloseTo(1.5, 9);
    expect(corners[0]!.z).toBeCloseTo(1.5, 9);
    for (const { x, z } of [corners.at(-1)!, moved.at(-1)!]) {
      expect(z * Math.cos(turn) - x * Math.sin(turn)).toBeCloseTo(1.5, 9);
    }
  }
});

test("a turn right back goes across the road", () => {
  const route = points([0, 0], [10, 0], [0, 0]);
  expectRoute(keepRight(route, 2), points([0, 2], [10, 2], [10, -2], [0, -2]));
});

test("repeated points, and points that are almost the same, change nothing", () => {
  const expected = points([0, 2], [8, 2], [8, 10]);
  const same = points([0, 0], [0, 0], [10, 0], [10, 0], [10, 0], [10, 10], [10, 10]);
  expectRoute(keepRight(same, 2), expected);
  // Without care, a hair backwards would be a turn right back.
  const hair = points([0, 0], [1e-9, 0], [10, 0], [10 - 1e-9, 0], [10, 10 + 1e-9], [10, 10]);
  const moved = keepRight(hair, 2);
  expect(moved).toHaveLength(3);
  for (const [i, { x, z }] of expected.entries()) {
    expect(Math.hypot(moved[i]!.x - x, moved[i]!.z - z)).toBeLessThan(1e-6);
  }
});

test("a very short route also moves", () => {
  expectRoute(keepRight(points([0, 0], [0.001, 0]), 2), points([0, 2], [0.001, 2]));
});

test("a route without two different points comes back as it is", () => {
  for (const route of [[], points([3, 4]), points([3, 4], [3, 4], [3, 4])]) {
    expect(keepRight(route, 2)).toEqual(route);
  }
});

test("distance 0 gives the same points", () => {
  const route = points([0, 0], [10, 0], [10, 0], [0, 0], [3, 7]);
  expect(keepRight(route, 0)).toEqual(route);
});

test("the input does not change", () => {
  const route = points([0, 0], [10, 0], [10, 0], [0, 0]);
  const copy = structuredClone(route);
  expect(keepRight(route, 0)[0]).not.toBe(route[0]);
  keepRight(route, 2);
  expect(route).toEqual(copy);
});

test("real routes stay near the road, on the right at both ends", () => {
  const { roads } = JSON.parse(readFileSync("public/data/roads.json", "utf8")) as RoadsFile;
  const net = createRoutes(
    roads.map((road) => ({ ...road, points: road.points.map(([x, z]) => ({ x, z })) })),
  );
  const places = roads.map((road) => road.points[0]!).map(([x, z]) => ({ x, z }));
  let checked = 0;
  for (const [i, from] of places.entries()) {
    const route = net.between(from, places[(i * 7 + 3) % places.length]!);
    if (!route || route.length < 2) continue;
    checked += 1;
    const metres = 1.5;
    const moved = keepRight(route, metres);
    const far = Math.max(...moved.map((point) => away(point, route)));
    expect(far).toBeLessThanOrEqual(2 * metres + 1e-9); // NaN would fail too
    const [start, next] = route as [Point, Point];
    const side = (next.x - start.x) * (moved[0]!.z - start.z);
    const other = (next.z - start.z) * (moved[0]!.x - start.x);
    expect((side - other) / Math.hypot(next.x - start.x, next.z - start.z)).toBeCloseTo(metres, 9);
    const end = route.at(-1)!;
    expect(Math.hypot(moved.at(-1)!.x - end.x, moved.at(-1)!.z - end.z)).toBeCloseTo(metres, 9);
  }
  expect(checked).toBeGreaterThan(20);
});

test("one distance for each piece: the same one everywhere is like a single number", () => {
  const route = points([0, 0], [10, 0], [10, 0], [10, 10], [0, 0], [0, -7], [0, 3]);
  expect(keepRight(route, route.slice(1).map(() => 1.3))).toEqual(keepRight(route, 1.3));
});

test("where the distance changes, the route moves across beside the piece with the larger one", () => {
  const route = points([0, 0], [20, 0], [40, 0]);
  expectRoute(keepRight(route, [0, 1]), points([0, 0], [20, 0], [25, 1], [40, 1]));
  expectRoute(keepRight(route, [2, 1]), points([0, 2], [15, 2], [20, 1], [40, 1]));
});

test("a short piece between two smaller distances does not reach its own", () => {
  const route = points([0, 0], [20, 0], [24, 0], [44, 0]);
  const expected = points([0, 0], [20, 0], [22, 0.4], [24, 0], [44, 0]);
  expectRoute(keepRight(route, [0, 2, 0]), expected);
});

test("moving across goes on over several short pieces", () => {
  const route = points([0, 0], [20, 0], [22, 0], [24, 0], [40, 0]);
  const expected = points([0, 0], [20, 0], [22, 0.4], [24, 0.8], [25, 1], [40, 1]);
  expectRoute(keepRight(route, [0, 1, 1, 1]), expected);
});

test("the distance of a repeated point does not count", () => {
  const route = points([0, 0], [10, 0], [10, 0], [10 + 1e-9, 0], [20, 0]);
  const moved = keepRight(route, [1, 0, 0, 1]);
  expectRoute(moved, points([0, 1], [10, 1], [20, 1]));
});

test("a sharp corner with distance 0 is a single point", () => {
  const route = points([0, 0], [20, 0], [0, 0]);
  expectRoute(keepRight(route, [1, 0]), points([0, 1], [15, 1], [20, 0], [0, 0]));
});

test("a list with the wrong length is a mistake in the code", () => {
  expect(() => keepRight(points([0, 0], [1, 0]), [1, 1])).toThrow(RangeError);
  expect(keepRight([], [])).toEqual([]);
});

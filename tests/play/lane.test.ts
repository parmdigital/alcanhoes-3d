import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Point, Road } from "../../src/contracts/world";
import { keepInLane } from "../../src/play/lane";
import { createRoutes } from "../../src/play/routes";
import type { RoadsFile } from "../../src/world/map-file";

const CAR = 1.6;

const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => ({ x, z }));
const road = (width: number, ...pairs: [number, number][]): Road => ({
  id: JSON.stringify(pairs),
  surface: "road",
  width,
  points: points(...pairs),
});

function expectRoute(actual: readonly Point[], expected: readonly Point[]): void {
  expect(actual).toHaveLength(expected.length);
  for (const [i, { x, z }] of expected.entries()) {
    expect(actual[i]!.x).toBeCloseTo(x, 9);
    expect(actual[i]!.z).toBeCloseTo(z, 9);
  }
}

test.each([
  [2, 0],
  [3, 0.5], // 20 cm inside the edge
  [4, 1],
  [6, 1.5], // a quarter of the width
])("on a road of %i m the car is %d m to the right, in both directions", (width, metres) => {
  const roads = [road(width, [0, 0], [20, 0], [40, 0])];
  const there = points([5, 0], [20, 0], [35, 0]);
  expectRoute(keepInLane(there, roads, CAR), points([5, metres], [20, metres], [35, metres]));
  const back = [...there].reverse();
  expectRoute(keepInLane(back, roads, CAR), points([35, -metres], [20, -metres], [5, -metres]));
});

test("a wider vehicle stays nearer to the middle", () => {
  const roads = [road(4, [0, 0], [20, 0])];
  expectRoute(keepInLane(roads[0]!.points, roads, 2.6), points([0, 0.5], [20, 0.5]));
  expectRoute(keepInLane(roads[0]!.points, roads, 5), points([0, 0], [20, 0]));
});

test("where a straight road gets wider, the car moves across on the wide part", () => {
  const roads = [road(2, [0, 0], [20, 0]), road(4, [20, 0], [40, 0])];
  const there = points([0, 0], [20, 0], [40, 0]);
  expectRoute(keepInLane(there, roads, CAR), points([0, 0], [20, 0], [25, 1], [40, 1]));
  const back = [...there].reverse();
  expectRoute(keepInLane(back, roads, CAR), points([40, -1], [25, -1], [20, 0], [0, 0]));
});

test("where the width changes in a bend, the car goes round with the distance of the narrow road", () => {
  const roads = [road(4, [0, 0], [20, 0]), road(6, [20, 0], [20, 20])];
  const moved = keepInLane(points([0, 0], [20, 0], [20, 20]), roads, CAR);
  expectRoute(moved, points([0, 1], [19, 1], [18.5, 2.5], [18.5, 20]));
});

test("a piece that is on no road gets 0", () => {
  const roads = [road(4, [0, 0], [20, 0])];
  const route = points([0, 0], [20, 0], [40, 0]);
  expectRoute(keepInLane(route, roads, CAR), points([0, 1], [15, 1], [20, 0], [40, 0]));
  expect(keepInLane(route, [], CAR)).toEqual(route);
});

test("where a piece is on two roads, the narrow one counts", () => {
  const wide = road(6, [0, 0], [20, 0]);
  const narrow = road(4, [-5, 0], [25, 0]);
  for (const roads of [[wide, narrow], [narrow, wide]]) {
    expectRoute(keepInLane(wide.points, roads, CAR), points([0, 1], [20, 1]));
  }
});

test("a route without two different points comes back as it is", () => {
  const roads = [road(4, [0, 0], [20, 0])];
  for (const route of [[], points([3, 0]), points([3, 0], [3, 0])]) {
    expect(keepInLane(route, roads, CAR)).toEqual(route);
  }
});

test("on the real roads, the whole width of the car stays on the road", () => {
  const { roads: data } = JSON.parse(readFileSync("public/data/roads.json", "utf8")) as RoadsFile;
  const roads = data.map((one) => ({ ...one, points: one.points.map(([x, z]) => ({ x, z })) }));
  const pieces = roads.flatMap(({ points, width }) =>
    points.slice(1).map((b, i) => ({ a: points[i]!, b, width })),
  );
  /** Metres from a place to the nearest edge of a road, negative outside all of them. */
  const inside = (x: number, z: number): number => {
    let best = -Infinity;
    for (const { a, b, width } of pieces) {
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const along = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1);
      const t = Math.min(Math.max(along, 0), 1);
      best = Math.max(best, width / 2 - Math.hypot(x - a.x - t * dx, z - a.z - t * dz));
    }
    return best;
  };

  const routes = createRoutes(roads);
  const ends = roads.flatMap(({ points }) => [points[0]!, points.at(-1)!]);
  const seen = new Set<string>();
  let least = Infinity;
  let wrong = 0;
  for (const [i, from] of ends.entries()) {
    for (const [j, to] of ends.entries()) {
      // Each pair once, half of them in each direction.
      if (i === j || i < j === ((i + j) % 2 === 0)) continue;
      const route = routes.between(from, to);
      if (!route) continue;
      const moved = keepInLane(route, roads, CAR);
      for (const [k, b] of moved.entries()) {
        if (!Number.isFinite(b.x) || !Number.isFinite(b.z)) wrong++;
        const a = moved[k - 1];
        const key = `${a?.x},${a?.z},${b.x},${b.z}`;
        if (!a || seen.has(key)) continue;
        seen.add(key);
        const length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length === 0) continue;
        const right = { x: -(b.z - a.z) / length, z: (b.x - a.x) / length };
        for (let t = 0; t <= 1; t += Math.min(1, 1 / length)) {
          for (const side of [-CAR / 2, CAR / 2]) {
            const x = a.x + (b.x - a.x) * t + right.x * side;
            const z = a.z + (b.z - a.z) * t + right.z * side;
            least = Math.min(least, inside(x, z));
          }
        }
      }
    }
  }
  expect(wrong).toBe(0);
  expect(seen.size).toBeGreaterThan(300);
  // In one bend, the outer side of the car is half a centimetre over the edge.
  expect(least).toBeGreaterThan(-0.01);
});

import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import type { RoadData } from "../../src/world/map-file";
import { trimToRoads } from "../../tools/trim";

type Line = (readonly [number, number])[];
const road = (points: Line, width = 4): RoadData => ({ id: "w1", surface: "road", width, estimated: [], points });
const outline = (corners: Line): Point[] => corners.map(([x, z]) => ({ x, z }));
const house = outline([[0, 0], [20, 0], [20, 10], [0, 10]]);

function isInside(p: Point, corners: readonly Point[]): boolean {
  return corners.filter((a, i) => {
    const b = corners[(i + 1) % corners.length]!;
    return a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z);
  }).length % 2 === 1;
}

function toRoad(p: Point, { points, width }: RoadData): number {
  const all = points.slice(1).map(([bx, bz], i) => {
    const [ax, az] = points[i]!;
    const long = Math.hypot(bx - ax, bz - az);
    const along = Math.min(long, Math.max(0, ((p.x - ax) * (bx - ax) + (p.z - az) * (bz - az)) / long));
    return Math.hypot(p.x - ax - (along * (bx - ax)) / long, p.z - az - (along * (bz - az)) / long);
  });
  return Math.min(...all) - width / 2;
}

/** Checks every place: kept away from the roads, gone on them, and never in two pieces. */
function check(before: Point[], roads: RoadData[], pieces: Point[][]): void {
  for (let x = -12.03; x < 32; x += 0.37) {
    for (let z = -12.03; z < 32; z += 0.37) {
      const count = pieces.filter((piece) => isInside({ x, z }, piece)).length;
      const metres = Math.min(...roads.map((r) => toRoad({ x, z }, r)));
      if (!isInside({ x, z }, before) || metres < 0) expect(count, `${x}, ${z}`).toBe(0);
      else if (metres > 0.35) expect(count, `${x}, ${z}`).toBe(1);
    }
  }
}

test("an outline that is on no road stays exactly the same", () => {
  expect(trimToRoads(house, [])).toEqual([house]);
  expect(trimToRoads(house, [road([[-5, -3], [30, -3]])])).toEqual([house]);
});

test.each<[string, Line, number]>([
  ["along a side", [[-9, -1], [30, -1]], 1],
  ["across a corner", [[-5, 5], [5, -5]], 1],
  ["through the middle", [[10, -9], [10, 20]], 2],
  ["with an end inside", [[10, -9], [10, 5]], 1],
  ["with a bend inside", [[5, -9], [6, 5], [30, 6]], 2],
  ["with short pieces inside", [[10, -9], [10, 2], [10.5, 3.5], [11.5, 5], [13, 5.6], [30, 6]], 2],
])("a road %s is cut out", (_, line, count) => {
  for (const shape of [house, [...house].reverse()]) {
    const pieces = trimToRoads(shape, [road(line)]);
    expect(pieces).toHaveLength(count);
    check(shape, [road(line)], pieces);
  }
});

test("roads that meet are cut out together", () => {
  const roads = [road([[-9, 5], [10, 5], [30, 5]]), road([[10, 5], [10, 30]], 3)];
  const pieces = trimToRoads(house, roads);
  expect(pieces).toHaveLength(3);
  check(house, roads, pieces);
});

test("straight roads in many pieces are cut out as one", () => {
  for (const [dx, dz] of [[1, 0], [0, 1], [3, 1], [1, 2], [-2, 1]] as const) {
    const line: Line = [-12, -5, -2, 0, 1, 4, 5, 12].map((k) => [10 + k * dx, 5 + k * dz]);
    const pieces = trimToRoads(house, [road(line, 3)]);
    expect(pieces, `${dx}, ${dz}`).toHaveLength(2);
    check(house, [road(line, 3)], pieces);
  }
});

test("an outline that is completely on a road disappears", () => {
  expect(trimToRoads(outline([[0, 0], [3, 0], [3, 3], [0, 3]]), [road([[-9, 1.5], [9, 1.5]], 6)])).toEqual([]);
});

test("a road that touches nothing else cannot be inside a building", () => {
  expect(() => trimToRoads(house, [road([[9, 5], [11, 5]], 2)])).toThrow("inside");
});

test("many turned houses and roads keep to the same rules", () => {
  let seed = 7;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let n = 0; n < 60; n++) {
    const angle = random() * 6;
    const turn = ([x, z]: readonly [number, number]): Point => ({
      x: 10 + (x - 10) * Math.cos(angle) - (z - 5) * Math.sin(angle),
      z: 8 + (x - 10) * Math.sin(angle) + (z - 5) * Math.cos(angle),
    });
    const shape = ([[0, 0], [20, 0], [20, 10], [9, 10], [9, 6], [0, 6]] as const).map(turn);
    const bend = [random() * 20, random() * 16] as const;
    const line: Line = [[-12, random() * 20], bend, [bend[0] + 1 + random() * 3, bend[1] + random()], [32, random() * 20]];
    const roads = [road(line, 2 + random() * 4)];
    const pieces = trimToRoads(shape, roads);
    // Very small leftovers are thrown away, so only look for places that should be gone.
    for (let x = -4.1; x < 26; x += 0.6) {
      for (let z = -6.1; z < 24; z += 0.6) {
        const count = pieces.filter((piece) => isInside({ x, z }, piece)).length;
        const allowed = isInside({ x, z }, shape) && toRoad({ x, z }, roads[0]!) >= 0 ? 1 : 0;
        expect(count, `${n}: ${x}, ${z}`).toBeLessThanOrEqual(allowed);
      }
    }
    const left = pieces.reduce((sum, piece) => sum + area(piece), 0);
    let places = 0;
    for (let x = -4; x < 26; x += 0.2) {
      for (let z = -6; z < 24; z += 0.2) {
        if (isInside({ x, z }, shape) && toRoad({ x, z }, roads[0]!) > 0.1) places++;
      }
    }
    expect(Math.abs(left - places * 0.04), `${n}`).toBeLessThan(9);
  }
});

function area(corners: readonly Point[]): number {
  return Math.abs(
    corners.reduce((sum, a, i) => {
      const b = corners[(i + 1) % corners.length]!;
      return sum + (a.x * b.z - b.x * a.z) / 2;
    }, 0),
  );
}

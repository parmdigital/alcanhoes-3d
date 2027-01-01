import { expect, test } from "vitest";
import type { Point, Road } from "../../src/contracts/world";
import { createStreetNames } from "../../src/play/street-name";

const at = (x: number, z: number): Point => ({ x, z });
const road = (name: string | undefined, width: number, ...pairs: [number, number][]): Road => ({
  id: JSON.stringify(pairs),
  ...(name === undefined ? {} : { name }),
  surface: "road",
  width,
  points: pairs.map(([x, z]) => at(x, z)),
});

/** The name at one place, for a player who has just arrived. */
const nameAt = (roads: Road[], x: number, z: number) => createStreetNames(roads).at(at(x, z));

/** Walks in steps of 10 cm and returns every name, without repeats in a row. */
function walk(roads: Road[], ...path: [number, number][]): (string | undefined)[] {
  const names = createStreetNames(roads);
  const seen: (string | undefined)[] = [names.at(at(...path[0]!))];
  for (const [i, [x, z]] of path.entries()) {
    const before = path[i - 1];
    if (!before) continue;
    const steps = Math.ceil(Math.hypot(x - before[0], z - before[1]) / 0.1);
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const name = names.at(at(before[0] + (x - before[0]) * t, before[1] + (z - before[1]) * t));
      if (name !== seen.at(-1)) seen.push(name);
    }
  }
  return seen;
}

// 6 m wide, so the edge is 3 m from the centre line and the name ends 6 m from it.
const EAST = road("Rua A", 6, [0, 0], [100, 0]);

test.each([
  ["in the middle", 50, 0, "Rua A"],
  ["on the edge", 50, 3, "Rua A"],
  ["just inside the 3 m", 50, 5.99, "Rua A"],
  ["just outside the 3 m", 50, 6.01, undefined],
  ["just inside, on the other side", 50, -5.99, "Rua A"],
  ["just before its end", -5.99, 0, "Rua A"],
  ["just past its end", -6.01, 0, undefined],
])("%s of a street", (_name, x, z, expected) => {
  expect(nameAt([EAST], x, z)).toBe(expected);
});

test("a bend belongs to the street, and the place inside it does not", () => {
  const bend = road("Rua da Curva", 6, [0, 0], [50, 0], [50, 50]);
  expect(nameAt([bend], 50, 0)).toBe("Rua da Curva");
  expect(nameAt([bend], 53, -3)).toBe("Rua da Curva"); // outside the corner, 4.2 m from it
  expect(nameAt([bend], 50, 40)).toBe("Rua da Curva");
  expect(nameAt([bend], 20, 30)).toBeUndefined();
});

test("the nearest edge wins, not the nearest centre line", () => {
  const wide = road("Larga", 10, [0, 0], [100, 0]);
  const narrow = road("Estreita", 2, [0, 9], [100, 9]);
  // 5.5 m from the centre of the wide one and 3.5 m from the centre of the narrow one.
  expect(nameAt([wide, narrow], 50, 5.5)).toBe("Larga");
  expect(nameAt([narrow, wide], 50, 5.5)).toBe("Larga");
});

test("a road without a name is ignored, even when it is the nearest", () => {
  const unnamed = road(undefined, 6, [50, -50], [50, 50]);
  expect(nameAt([unnamed], 50, 0)).toBeUndefined();
  expect(nameAt([unnamed, EAST], 50, 5)).toBe("Rua A");
});

test("without roads there is no name", () => {
  expect(nameAt([], 0, 0)).toBeUndefined();
});

test("the name is exactly as in the data", () => {
  const name = " Rua  do Pôço (norte)";
  expect(nameAt([road(name, 6, [0, 0], [10, 0])], 5, 0)).toBe(name);
});

test("turning at a junction changes the name once", () => {
  const south = road("Rua B", 6, [50, 0], [50, 80]);
  expect(walk([EAST, south], [0, 0], [50, 0], [50, 80])).toEqual(["Rua A", "Rua B"]);
  expect(walk([EAST, south], [50, 80], [50, 0], [0, 0])).toEqual(["Rua B", "Rua A"]);
});

test("going straight on across another street does not change the name", () => {
  for (const width of [3, 6, 12]) {
    const across = road("Travessa", width, [50, -50], [50, 50]);
    expect(walk([EAST, across], [0, 0], [100, 0]), `${width} m wide`).toEqual(["Rua A"]);
  }
});

test("small steps back and forth between two streets do not make the name flicker", () => {
  const beside = road("Rua B", 6, [0, 10], [100, 10]);
  const names = createStreetNames([EAST, beside]);
  expect(names.at(at(50, 4.9))).toBe("Rua A");
  // Halfway is z = 5. Here the other street is nearer, but by less than 1 m.
  for (let i = 0; i < 10; i++) {
    expect(names.at(at(50, 5.4))).toBe("Rua A");
    expect(names.at(at(50, 4.6))).toBe("Rua A");
  }
  expect(names.at(at(50, 5.6))).toBe("Rua B");
  expect(names.at(at(50, 4.6))).toBe("Rua B");
});

test("the name ends when the player leaves, and comes back", () => {
  expect(walk([EAST], [50, 0], [50, 20], [50, 0])).toEqual(["Rua A", undefined, "Rua A"]);
});

test("a street cut into several roads keeps its name", () => {
  const next = road("Rua A", 4, [100, 0], [200, 0]);
  expect(walk([EAST, next], [0, 0], [200, 0])).toEqual(["Rua A"]);
});

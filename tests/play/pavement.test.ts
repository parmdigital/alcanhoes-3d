import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Bounds, Collider, Point, Road, Surface } from "../../src/contracts/world";
import { createNearby } from "../../src/play/car-body";
import { isFree } from "../../src/play/collide";
import { createFollower } from "../../src/play/follow";
import { pavementLines } from "../../src/play/pavement";
import { PERSON } from "../../src/play/walk";
import { readTerrain } from "../../src/world/terrain";
import { createVillage } from "../../src/world/village";

const BOUNDS: Bounds = { minX: -100, maxX: 100, minZ: -100, maxZ: 100 };

const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => ({ x, z }));
const road = (width: number, line: Point[], surface: Surface = "road"): Road => ({
  id: JSON.stringify(line),
  surface,
  width,
  points: line,
});
/** A trunk of 40 cm. High above the road, as on a steep slope: it counts all the same. */
const tree = (x: number, z: number): Collider => ({
  id: `${x},${z}`,
  footprint: points([x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]),
  bottom: 50,
  top: 55,
});
const metresOf = (line: readonly Point[]): number => createFollower(line).metres;

const street = road(5, points([0, 0], [40, 0]));

test("a straight road has a line at each side, 30 cm inside the edge", () => {
  const lines = pavementLines([street], [], BOUNDS);
  expect(lines).toHaveLength(2);
  const [right, left] = lines as [Point[], Point[]];
  for (const [line, [from, to]] of [
    [right, points([0, 2.2], [40, 2.2])],
    [left, points([40, -2.2], [0, -2.2])],
  ] as const) {
    expect(line).toHaveLength(2);
    expect(line[0]!.x).toBeCloseTo(from!.x, 9);
    expect(line[0]!.z).toBeCloseTo(from!.z, 9);
    expect(line[1]!.x).toBeCloseTo(to!.x, 9);
    expect(line[1]!.z).toBeCloseTo(to!.z, 9);
  }
});

test("a road without calçada at its sides has no line", () => {
  const line = points([0, 0], [40, 0]);
  expect(pavementLines([road(4.9, line)], [], BOUNDS)).toEqual([]);
  expect(pavementLines([road(6, line, "dirt")], [], BOUNDS)).toEqual([]);
  expect(pavementLines([], [], BOUNDS)).toEqual([]);
});

test("the line follows a bend", () => {
  const lines = pavementLines([road(5, points([0, 0], [20, 0], [38, 8]))], [], BOUNDS);
  expect(lines.map((line) => line.length)).toEqual([3, 3]);
});

test("in a right angle, the outer line is cut where the corner is off the calçada", () => {
  const lines = pavementLines([road(5, points([0, 0], [30, 0], [30, 30]))], [], BOUNDS);
  // The inner line goes round whole.
  expect(lines.map((line) => line.length)).toEqual([3, 2, 2]);
  for (const { x, z } of lines.slice(1).flat()) {
    if (x > 30 && z < 0) expect(Math.hypot(x - 30, z)).toBeLessThanOrEqual(2.5);
  }
});

test("a tree cuts a line in two, and the other side stays whole", () => {
  const lines = pavementLines([street], [tree(18, 2.2)], BOUNDS);
  expect(lines.map((line) => Math.round(metresOf(line)))).toEqual([17, 21, 40]);
  for (const { x } of lines.slice(0, 2).flat()) {
    expect(Math.abs(x - 18)).toBeGreaterThanOrEqual(0.2 + PERSON.radius - 0.001);
  }
});

test("a piece shorter than 15 m is left out", () => {
  const lines = pavementLines([street], [tree(10, 2.2)], BOUNDS);
  expect(lines.map((line) => Math.round(metresOf(line)))).toEqual([29, 40]);
  expect(pavementLines([road(5, points([0, 0], [14.9, 0]))], [], BOUNDS)).toEqual([]);
  expect(pavementLines([road(5, points([0, 0], [15.1, 0]))], [], BOUNDS)).toHaveLength(2);
});

test("a side road cuts the line at its side only", () => {
  const side = road(4, points([20, 0], [20, 30]));
  const lines = pavementLines([street, side], [], BOUNDS);
  expect(lines.map((line) => Math.round(metresOf(line)))).toEqual([18, 18, 40]);
  for (const { x } of lines.slice(0, 2).flat()) expect(Math.abs(x - 20)).toBeGreaterThan(2);
});

test("a side road of calçada does not cut it", () => {
  const side = road(4, points([20, 0], [20, 30]), "calcada");
  expect(pavementLines([street, side], [], BOUNDS)).toHaveLength(2);
});

test("the lines stay 6 m inside the edge of the village", () => {
  const lines = pavementLines([road(5, points([-150, 0], [150, 0]))], [], BOUNDS);
  const xs = lines.flat().map(({ x }) => x);
  expect(Math.max(...xs)).toBeCloseTo(94, 0);
  expect(Math.max(...xs)).toBeLessThanOrEqual(94);
  expect(Math.min(...xs)).toBeGreaterThanOrEqual(-94);
  expect(pavementLines([road(5, points([-50, 97], [50, 97]))], [], BOUNDS)).toEqual([]);
});

const load = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
const village = createVillage(
  { roads: load("roads"), buildings: load("buildings"), walls: load("walls"), trees: load("trees") },
  readTerrain(new Uint8Array(readFileSync("public/data/terrain.bin")).buffer),
);

test("the lines of the real village are free, on the calçada, and as many as were measured", () => {
  const lines = pavementLines(village.roads, village.colliders, village.bounds);
  const nearby = createNearby(village.colliders);
  const wrong = lines.flatMap((line) => {
    const follower = createFollower(line);
    const places = Array.from({ length: Math.ceil(follower.metres / 2) }, (_, i) => follower.at(i * 2));
    return places.filter(
      (p) =>
        village.surfaceAt(p.x, p.z) !== "calcada" ||
        !isFree(p, village.heightAt(p.x, p.z), PERSON, nearby(p)),
    );
  });
  expect(wrong).toEqual([]);
  // If this changes, a road, a wall or a tree has moved.
  expect(lines).toHaveLength(36);
  expect(lines.reduce((sum, line) => sum + metresOf(line), 0)).toBeCloseTo(2713, -1);
});

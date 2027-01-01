import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Collider, Point } from "../../src/contracts/world";
import { createCar, type CarState, PARKED } from "../../src/play/car";
import { createFollower } from "../../src/play/follow";
import { createRoutes } from "../../src/play/routes";
import { canEnter, placeToLeave } from "../../src/play/ride";
import { readTerrain } from "../../src/world/terrain";
import { createVillage } from "../../src/world/village";

// A driver that follows the middle of every street of the real village.
const load = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
const village = createVillage(
  { roads: load("roads"), buildings: load("buildings"), walls: load("walls"), trees: load("trees") },
  readTerrain(new Uint8Array(readFileSync("public/data/terrain.bin")).buffer),
);
const routes = createRoutes(village.roads);

const boxes = village.colliders.map((c) => {
  const xs = c.footprint.map((p) => p.x);
  const zs = c.footprint.map((p) => p.z);
  return { c, x1: Math.min(...xs) - 3, x2: Math.max(...xs) + 3, z1: Math.min(...zs) - 3, z2: Math.max(...zs) + 3 };
});
const near = (p: Point): Collider[] =>
  boxes.filter((b) => p.x > b.x1 && p.x < b.x2 && p.z > b.z1 && p.z < b.z2).map((b) => b.c);

/** True if a side of the car crosses a wall. Written again here so that it can catch mistakes. */
function isInWall({ x, z, heading }: CarState): boolean {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
  // An outline of the car that is 1 cm smaller, without the tips of the corners.
  const sides = ([[1.89, 0.5], [1.6, 0.79], [-1.6, 0.79], [-1.89, 0.5], [-1.89, -0.5], [-1.6, -0.79], [1.6, -0.79], [1.89, -0.5]] as const)
    .map(([f, r]) => ({ x: x + sin * f + cos * r, z: z - cos * f + sin * r }));
  const side = (a: Point, b: Point, p: Point): boolean =>
    (b.x - a.x) * (p.z - a.z) > (b.z - a.z) * (p.x - a.x);
  return near({ x, z }).some(({ footprint }) =>
    footprint.some((c, i) => {
      const d = footprint[(i + 1) % footprint.length]!;
      return sides.some((a, j) => {
        const b = sides[(j + 1) % sides.length]!;
        return side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
      });
    }),
  );
}

interface Trip {
  readonly arrived: boolean;
  readonly inWall: number;
  readonly last: CarState;
  readonly stops: readonly CarState[];
}

/** Looks a little ahead on the route and steers towards it. Against a wall, it goes back a bit. */
function drive(route: readonly Point[], ahead = 2.5, seconds = 240): Trip {
  const follower = createFollower(route);
  const begin = Math.min(2.2, follower.metres / 2);
  const start = follower.at(begin);
  const car = createCar(village, start);
  let state = car.update(0, PARKED);
  let along = begin;
  let back = 0;
  let stuck = 0;
  let inWall = 0;
  const stops: CarState[] = [];
  const goal = follower.metres - 2.2;
  for (let frame = 0; frame < 60 * seconds && along < goal; frame++) {
    // The place on the route next to the car.
    for (let next = along; next < along + 1; next += 0.1) {
      const [a, b] = [follower.at(next), follower.at(along)];
      if (Math.hypot(a.x - state.x, a.z - state.z) < Math.hypot(b.x - state.x, b.z - state.z)) along = next;
    }
    const aim = follower.at(along + ahead + state.speed * 0.3);
    const away = Math.atan2(aim.x - state.x, state.z - aim.z) - state.heading;
    const turn = Math.atan2(Math.sin(away), Math.cos(away));
    const right = Math.max(-1, Math.min(1, turn * 2.5));
    const slow = Math.abs(turn) > 0.25 ? 2 : 5;
    stuck = back === 0 && Math.abs(state.speed) < 0.15 ? stuck + 1 : 0;
    if (stuck > 40) back = 50;
    if (back > 0) back--;
    const intent =
      back > 0
        ? { forward: -1, right: -Math.sign(right), brake: false }
        : { forward: state.speed > slow ? 0 : 1, right, brake: state.speed > slow + 2 };
    state = car.update(1 / 60, intent);
    if (frame % 3 === 0 && isInWall(state)) inWall++;
    if (frame % 120 === 0) stops.push({ ...state, speed: 0 });
  }
  return { arrived: along >= goal, inWall, last: state, stops };
}

const isAlley = (i: number): boolean => village.roads[i]!.name === "Beco do Forno";

const trips = village.roads.flatMap((road, i) =>
  isAlley(i) ? [] : [road.points, [...road.points].reverse()].map((route) => ({ name: road.name ?? road.id, ...drive(route) })),
);

test("the car drives along every street, in both directions, except Beco do Forno", () => {
  expect(trips).toHaveLength(44);
  const failed = trips.filter((t) => !t.arrived);
  expect(failed.map((t) => `${t.name} at ${t.last.x.toFixed(1)}, ${t.last.z.toFixed(1)}`)).toEqual([]);
  expect(trips.reduce((sum, t) => sum + t.inWall, 0)).toBe(0);
});

test("wherever it stops on a street, there is room to get out", () => {
  const stops = trips.flatMap((t) => t.stops);
  expect(stops.length).toBeGreaterThan(300);
  expect(stops.filter((s) => !placeToLeave(village, s)).map((s) => `${s.x}, ${s.z}`)).toEqual([]);
});

test("it turns from every street into every other one that it meets", () => {
  const failed: string[] = [];
  let turns = 0;
  let inWall = 0;
  village.roads.forEach((a, i) => {
    village.roads.forEach((b, j) => {
      if (i === j || isAlley(i) || isAlley(j)) return;
      for (const corner of a.points.filter((p) => b.points.some((q) => q.x === p.x && q.z === p.z))) {
        for (const from of arms(a.points, corner)) {
          for (const to of arms(b.points, corner)) {
            const route = [...[...from].reverse(), ...to.slice(1)];
            turns++;
            // Some corners need a wide turn and others a tight one. A person sees which.
            const arrived = [2.5, 1.5, 3.5].some((ahead) => {
              const trip = drive(route, ahead, 40);
              inWall += trip.inWall;
              return trip.arrived;
            });
            if (!arrived) failed.push(`${a.name ?? a.id} -> ${b.name ?? b.id} at ${corner.x}, ${corner.z}`);
          }
        }
      }
    });
  });
  expect(turns).toBeGreaterThan(50);
  expect(failed).toEqual([]);
  expect(inWall).toBe(0);
});

/** The parts of a road that start at a corner, up to 15 m long. */
function arms(points: readonly Point[], corner: Point): Point[][] {
  const at = points.findIndex((p) => p.x === corner.x && p.z === corner.z);
  return [points.slice(at), points.slice(0, at + 1).reverse()].flatMap((line) => {
    if (line.length < 2) return [];
    const follower = createFollower(line);
    const arm: Point[] = [];
    for (let d = 0; d <= Math.min(15, follower.metres); d += 0.5) arm.push(follower.at(d));
    return arm.length > 10 ? [arm] : [];
  });
}

test("it climbs the two steepest streets from a standstill", () => {
  for (const [x, z] of [[-67, 131], [-174, 15]] as const) {
    const road = village.roads.find((r) => {
      const place = routes.between({ x, z }, { x, z })![0]!;
      return createRoutes([r]).between({ x, z }, { x, z })!.some((p) => p.x === place.x && p.z === place.z);
    })!;
    // The steepest 5 m near this place, going up.
    const follower = createFollower(road.points);
    let best = { climb: 0, d: 0, up: 1 };
    for (let d = 0; d < follower.metres - 5; d += 0.5) {
      const [a, b] = [follower.at(d), follower.at(d + 5)];
      const climb = (village.heightAt(b.x, b.z) - village.heightAt(a.x, a.z)) / 5;
      if (Math.abs(climb) > best.climb) best = { climb: Math.abs(climb), d: d + 2.5, up: Math.sign(climb) };
    }
    expect(best.climb).toBeGreaterThan(0.17);
    const place = follower.at(best.d);
    const start = { x: place.x, z: place.z, heading: place.heading + (best.up < 0 ? Math.PI : 0) };
    const car = createCar(village, start);
    for (let i = 0; i < 120; i++) car.update(1 / 60, { forward: 0, right: 0, brake: false });
    const still = car.update(0, PARKED);
    expect(still).toMatchObject({ x: start.x, z: start.z });
    let end = still;
    for (let i = 0; i < 60; i++) end = car.update(1 / 60, { forward: 1, right: 0, brake: false });
    expect(end.y - still.y).toBeGreaterThan(0.1);
    expect(end.speed).toBeGreaterThan(1);
  }
});

test("the car waits on a street near the player, clear of the walls and with its door free", () => {
  const start = village.spawnPoints.find((s) => s.kind === "player")!;
  const spawn = village.spawnPoints.find((s) => s.kind === "car")!;
  const parked = createCar(village, spawn).update(1, PARKED);
  expect(parked).toMatchObject({ x: spawn.x, z: spawn.z, heading: spawn.heading });
  expect(village.surfaceAt(spawn.x, spawn.z)).toBe("road");
  expect(Math.hypot(spawn.x - start.x, spawn.z - start.z)).toBeLessThan(12);
  const door = placeToLeave(village, parked)!;
  expect(canEnter(parked, door)).toBe(true);
  expect(village.surfaceAt(door.x, door.z)).toBe("road");
});

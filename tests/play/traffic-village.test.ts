import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createCar, PARKED } from "../../src/play/car";
import { createNearby, fromCar, metresFromCar, type Placed, pushOut } from "../../src/play/car-body";
import { touchedPlaces } from "../../src/play/clear-route";
import { findLoop, LOOPS } from "../../src/play/loop";
import { createStreetNames } from "../../src/play/street-name";
import { createTraffic } from "../../src/play/traffic";
import { createWalker } from "../../src/play/walk";
import { readTerrain } from "../../src/world/terrain";
import { createVillage } from "../../src/world/village";

// The cars on the real roads of the village, between its real houses.
const load = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
const village = createVillage(
  { roads: load("roads"), buildings: load("buildings"), walls: load("walls"), trees: load("trees") },
  readTerrain(new Uint8Array(readFileSync("public/data/terrain.bin")).buffer),
);
const loops = LOOPS.map((through) => findLoop(village, through)!);
const places = loops.map((loop) =>
  Array.from({ length: Math.ceil(loop.metres / 0.5) }, (_, i) => loop.at(i * 0.5)),
);
const spawn = (kind: string) => village.spawnPoints.find((one) => one.kind === kind)!;

test("both loops exist, have the length that was measured, and close", () => {
  expect(loops.map(({ metres }) => Math.round(metres / 10))).toEqual([59, 41]);
  for (const loop of loops) {
    const [before, after] = [loop.at(-0.25), loop.at(0)];
    expect(Math.hypot(before.x - after.x, before.z - after.z)).toBeLessThan(0.3);
  }
});

test("no car touches a wall, a tree or the edge of the village", () => {
  const nearby = createNearby(village.colliders);
  const touching = places.flat().filter((place) => pushOut(place, nearby(place), village.bounds)?.touched ?? true);
  expect(touching).toEqual([]);
  for (const loop of places) expect(touchedPlaces(loop, nearby, village.bounds)).toEqual([]);
});

test("they stay 6 m inside the edge of the village", () => {
  const { minX, maxX, minZ, maxZ } = village.bounds;
  const toEdge = places.flat().map(({ x, z }) => Math.min(x - minX, maxX - x, z - minZ, maxZ - z));
  expect(Math.min(...toEdge)).toBeGreaterThan(6);
});

test("the wheels are on a road, except for a little in the sharpest corners", () => {
  const wheels = places.flat().flatMap((place) =>
    [-1.2, 1.2].flatMap((front) => [-0.68, 0.68].map((right) => fromCar(place, front, right))),
  );
  const beside = wheels.filter(({ x, z }) => village.surfaceAt(x, z) === "grass");
  expect(beside.length / wheels.length).toBeLessThan(0.01);
});

test("the loops never meet, and stay away from where the player and the car start", () => {
  const a: readonly Placed[] = places[0]!;
  const b: readonly Placed[] = places[1]!;
  const apart = (p: Placed, others: readonly Placed[]) =>
    Math.min(...others.map((q) => Math.hypot(p.x - q.x, p.z - q.z)));
  expect(Math.min(...a.map((p) => apart(p, b)))).toBeGreaterThan(10);
  for (const start of [spawn("player"), spawn("car")]) {
    expect(Math.min(...[...a, ...b].map((place) => metresFromCar(place, start)))).toBeGreaterThan(10);
  }
});

test("they pass through the named streets", () => {
  const names = createStreetNames(village.roads);
  const passed = new Set(places.flat().map((place) => names.at(place)));
  for (const name of ["Rua de Santa Marta", "Rua Cidade de Santarém", "Rua Dom Pedro I", "Rua António Bastos"]) {
    expect(passed).toContain(name);
  }
});

test("in ten minutes every car makes its laps, without standing still", () => {
  const traffic = createTraffic(village, loops);
  const frame = { seconds: 1 / 20, car: spawn("car"), person: spawn("player"), seesAll: false };
  let cars = traffic.update(frame);
  let slowest = Infinity;
  for (let i = 0; i < 20 * 600; i++) {
    cars = traffic.update(frame);
    if (i > 100) slowest = Math.min(slowest, ...cars.map(({ speed }) => speed));
  }
  expect(cars).toHaveLength(4);
  expect(slowest).toBeGreaterThan(1);
  for (const [i, { driven }] of cars.entries()) expect(driven).toBeGreaterThan(4 * loops[i < 2 ? 0 : 1]!.metres);
});

test("the player cannot drive or walk through them, and can always drive away again", () => {
  const traffic = createTraffic(village, loops);
  const solid = () => traffic.colliders;
  const [other] = traffic.update({ seconds: 0, car: spawn("car"), seesAll: false });
  const behind = { ...fromCar(other!, -12, 0), heading: other!.heading };

  const car = createCar(village, behind, solid);
  let state = car.update(0, PARKED);
  for (let i = 0; i < 300; i++) state = car.update(1 / 60, { forward: 1, right: 0, brake: false });
  const gap = Math.hypot(state.x - other!.x, state.z - other!.z);
  expect(gap).toBeGreaterThan(3.6);
  expect(gap).toBeLessThan(5);
  for (let i = 0; i < 120; i++) state = car.update(1 / 60, { forward: -1, right: 0, brake: false });
  expect(Math.hypot(state.x - other!.x, state.z - other!.z)).toBeGreaterThan(gap + 2);

  const walker = createWalker(village, behind, solid);
  let person = walker.update(0, { forward: 0, right: 0, run: false }, 0);
  for (let i = 0; i < 300; i++) {
    person = walker.update(1 / 60, { forward: 1, right: 0, run: true }, other!.heading);
    expect(metresFromCar(other!, person)).toBeGreaterThan(0.34);
  }
});

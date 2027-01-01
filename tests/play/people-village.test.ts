import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { createCar, type DriveIntent, PARKED } from "../../src/play/car";
import { createNearby, metresFromCar, type Placed } from "../../src/play/car-body";
import { isFree } from "../../src/play/collide";
import { createFollower } from "../../src/play/follow";
import { findLoop, LOOPS } from "../../src/play/loop";
import { createPeople } from "../../src/play/people";
import { findStroll, STROLLS } from "../../src/play/strolls";
import { createWalker, PERSON } from "../../src/play/walk";
import { readTerrain } from "../../src/world/terrain";
import { createVillage } from "../../src/world/village";

// The people on the real calçada, between the real houses and the cars.
const load = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
const village = createVillage(
  { roads: load("roads"), buildings: load("buildings"), walls: load("walls"), trees: load("trees") },
  readTerrain(new Uint8Array(readFileSync("public/data/terrain.bin")).buffer),
);
const lines = STROLLS.map((ends) => findStroll(village, ends)!);
const places = lines.map((line) => {
  const path = createFollower(line);
  return Array.from({ length: Math.ceil(path.metres / 0.25) + 1 }, (_, i) => path.at(i * 0.25));
});
const spawn = (kind: string) => village.spawnPoints.find((one) => one.kind === kind)!;

test("there are eight ways to walk, each at least 30 m long", () => {
  const metres = lines.map((line) => createFollower(line).metres);
  expect(metres).toHaveLength(8);
  for (const one of metres) {
    expect(one).toBeGreaterThan(30);
    expect(one).toBeLessThan(110); // no detour
  }
});

test("everybody stays on the calçada, and out of walls and trees", () => {
  const nearby = createNearby(village.colliders);
  for (const place of places.flat()) {
    expect(village.surfaceAt(place.x, place.z)).toBe("calcada");
    expect(isFree(place, village.heightAt(place.x, place.z), PERSON, nearby(place))).toBe(true);
  }
});

test("nobody walks where a car drives, or where the car of the player starts", () => {
  const cars: Placed[] = LOOPS.map((through) => findLoop(village, through)!).flatMap((loop) =>
    Array.from({ length: Math.ceil(loop.metres / 0.5) }, (_, i) => loop.at(i * 0.5)),
  );
  cars.push(spawn("car"));
  const gaps = places.flat().map((p) => Math.min(...cars.map((car) => metresFromCar(car, p))));
  expect(Math.min(...gaps)).toBeGreaterThan(PERSON.radius + 0.1);
});

test("no two people can meet", () => {
  for (const [i, mine] of places.entries()) {
    for (const others of places.slice(i + 1)) {
      const gap = Math.min(
        ...mine.map((p) => Math.min(...others.map((q) => Math.hypot(p.x - q.x, p.z - q.z)))),
      );
      expect(gap).toBeGreaterThan(2 * PERSON.radius + 0.1);
    }
  }
});

test("in ten minutes everybody keeps walking", () => {
  const people = createPeople(village, lines);
  const frame = { seconds: 1 / 10, car: spawn("car"), person: { x: 0, z: -200 } };
  for (let i = 0; i < 10 * 600; i++) people.update(frame);
  for (const { walked } of people.places) expect(walked).toBeGreaterThan(300);
});

test("the player cannot walk through them", () => {
  const people = createPeople(village, lines);
  const [somebody] = people.places;
  const from = places[0]!.find((p) => Math.abs(Math.hypot(p.x - somebody!.x, p.z - somebody!.z) - 3) < 0.5)!;
  const walker = createWalker(village, from, () => people.colliders);
  const heading = Math.atan2(somebody!.x - from.x, from.z - somebody!.z);
  for (let i = 0; i < 240; i++) {
    const { x, z } = walker.update(1 / 60, { forward: 1, right: 0, run: true }, heading);
    expect(Math.hypot(x - somebody!.x, z - somebody!.z)).toBeGreaterThan(0.6);
  }
});

const open = { ...village, colliders: [], heightAt: () => 0, surfaceAt: () => "road" as const };
const GO: DriveIntent = { forward: 1, right: 0, brake: false };

/** Drives on open ground, and returns the smallest distance to the people. */
function approach(
  start: Placed,
  people: { x: number; z: number }[],
  intent: DriveIntent,
  seconds = 15,
) {
  const car = createCar(open, start, undefined, () => people);
  let state = car.update(0, PARKED);
  let gap = Infinity;
  let fastest = 0;
  let hardest = 0; // metres per second lost in each second
  for (let i = 0; i < seconds * 60; i++) {
    const before = Math.abs(state.speed);
    state = car.update(1 / 60, intent);
    hardest = Math.max(hardest, (before - Math.abs(state.speed)) * 60);
    gap = Math.min(gap, ...people.map((p) => metresFromCar(state, p)));
    fastest = Math.max(fastest, Math.abs(state.speed));
  }
  return { car, state, gap, fastest, hardest };
}

test("the car of the player stops by itself before a person, also at 50 km/h", () => {
  const { state, gap, fastest, hardest, car } = approach({ x: 0, z: 100, heading: 0 }, [{ x: 0.5, z: 0 }], GO);
  expect(fastest).toBeCloseTo(14, 1);
  expect(state.speed).toBeCloseTo(0, 2);
  expect(gap).toBeGreaterThan(PERSON.radius + 0.4);
  expect(gap).toBeLessThan(2);
  expect(hardest).toBeLessThan(12); // it brakes, and does not stop dead
  // It can always go back.
  let back = state;
  for (let i = 0; i < 120; i++) back = car.update(1 / 60, { ...GO, forward: -1 });
  expect(back.z).toBeGreaterThan(state.z + 2);
});

test("it also stops when it goes backwards, and in a bend", () => {
  const back = approach({ x: 0, z: 0, heading: 0 }, [{ x: 0, z: 15 }], { ...GO, forward: -1 });
  expect(back.fastest).toBeGreaterThan(3);
  expect(back.gap).toBeGreaterThan(PERSON.radius + 0.1);
  // A circle of people around the start: it must meet one of them.
  const ring = Array.from({ length: 40 }, (_, i) => {
    const angle = (i * 2 * Math.PI) / 40;
    return { x: 10 * Math.sin(angle), z: 10 * Math.cos(angle) };
  });
  for (const right of [-1, -0.3, 0.3, 1]) {
    expect(approach({ x: 0, z: 0, heading: 0 }, ring, { ...GO, right }).gap).toBeGreaterThan(PERSON.radius);
  }
});

test("it does not brake for somebody who stands beside its way, or behind it", () => {
  for (const person of [{ x: 1.5, z: 0 }, { x: -1.5, z: 0 }, { x: 0, z: 104 }]) {
    const { state } = approach({ x: 0, z: 100, heading: 0 }, [person], GO, 10);
    expect(state.speed).toBeCloseTo(14, 1);
  }
});

test("in a bend it looks where it goes, not straight on", () => {
  // Seen from above, the car turns right in a circle. One person stands on it, another straight on.
  const turning = { ...GO, forward: 0.25, right: 1 }; // slow, so that the circle stays the same
  const alone = createCar(open, { x: 0, z: 0, heading: 0 });
  let on = alone.update(0, PARKED);
  while (on.heading < 2) on = alone.update(1 / 60, turning);
  const hit = approach({ x: 0, z: 0, heading: 0 }, [on], turning, 12);
  expect(hit.state.speed).toBeCloseTo(0, 2);
  expect(hit.gap).toBeGreaterThan(PERSON.radius + 0.3);
  expect(hit.hardest).toBeLessThan(12);
  expect(approach({ x: 0, z: 0, heading: 0 }, [{ x: 0, z: -9 }], turning, 12).state.speed).toBeGreaterThan(3);
});

test("next to somebody who stands close, it can still drive away", () => {
  const { state } = approach({ x: 0, z: 0, heading: 0 }, [{ x: 1.25, z: 0 }], GO, 5);
  expect(state.z).toBeLessThan(-20);
});

import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import type { CarState } from "../../src/play/car";
import { CAR, carsTouch, metresFromCar, type Placed } from "../../src/play/car-body";
import { createLoop } from "../../src/play/loop";
import { createTraffic } from "../../src/play/traffic";

const AWAY = { x: 5000, z: 5000, heading: 0 };
const flat = { heightAt: () => 10 };

/** A block with the clock, from the middle of its north side. */
const block = (size: number) =>
  createLoop(
    [[0, 0], [size / 2, 0], [size / 2, size], [-size / 2, size], [-size / 2, 0], [0, 0]].map(
      ([x, z]) => ({ x: x!, z: z! }),
    ),
  );

interface Options {
  readonly size?: number;
  readonly fps?: number;
  readonly world?: { heightAt(x: number, z: number): number };
}
function create({ size = 100, fps = 60, world = flat }: Options = {}) {
  const loop = block(size);
  const traffic = createTraffic(world, [loop]);
  let cars: readonly CarState[] = [];
  const run = (
    seconds: number,
    others: { person?: Point; car?: Placed; seesAll?: boolean } = {},
    check: (cars: readonly CarState[]) => void = () => {},
  ) => {
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      cars = traffic.update({ seconds: 1 / fps, car: AWAY, seesAll: false, ...others });
      check(cars);
    }
    return cars;
  };
  return { loop, traffic, run };
}

test.each([20, 60])("two cars go round, and never touch (%d fps)", (fps) => {
  const { loop, run } = create({ fps });
  const cars = run(300, {}, ([a, b]) => expect(carsTouch(a!, b!, 1)).toBe(false));
  expect(cars).toHaveLength(2);
  for (const { driven, speed } of cars) {
    expect(driven).toBeGreaterThan(3 * loop.metres);
    expect(speed * 3.6).toBeLessThanOrEqual(30 + 1e-9);
  }
});

test("a car waits at least 1.5 m before a person in the road, and then goes on", () => {
  const { loop, run } = create();
  const person = loop.at(30);
  const closest = { metres: Infinity };
  const look = (cars: readonly CarState[]): void => {
    for (const car of cars) closest.metres = Math.min(closest.metres, metresFromCar(car, person));
  };
  const [first] = run(20, { person }, look);
  expect(first!.speed).toBe(0);
  expect(closest.metres).toBeGreaterThan(1.5);
  expect(closest.metres).toBeLessThan(3);
  expect(run(5)[0]!.speed).toBeGreaterThan(4);
});

test("a person who stands beside the road does not stop the cars", () => {
  const { loop, run } = create();
  const { x, z } = loop.at(30);
  const cars = run(60, { person: { x, z: z - CAR.width / 2 - 0.6 } });
  expect(cars[0]!.driven).toBeGreaterThan(250);
});

test("a person who steps out right in front of a car is not hit", () => {
  for (const metres of [0.5, 1, 2, 4, 8]) {
    const { traffic, run } = create();
    const [car] = run(6);
    expect(car!.speed * 3.6).toBeGreaterThan(25);
    const ahead = CAR.length / 2 + 0.35 + metres;
    const person = { x: car!.x + Math.sin(car!.heading) * ahead, z: car!.z - Math.cos(car!.heading) * ahead };
    for (let i = 0; i < 200; i++) {
      const [now] = traffic.update({ seconds: 1 / 60, car: AWAY, person, seesAll: false });
      expect(metresFromCar(now!, person)).toBeGreaterThanOrEqual(0.35);
    }
  }
});

test("a parked car makes all of them wait, and then they go on", () => {
  const { loop, run } = create();
  const car = loop.at(30);
  // The player stands beside it, so they wait as long as it takes.
  const near = { x: car.x, z: car.z - 5 };
  const waiting = run(90, { car, person: near }, ([a, b]) => {
    expect(carsTouch(a!, b!, 0.5)).toBe(false);
    for (const one of [a!, b!]) expect(carsTouch(one, car, 0.5)).toBe(false);
  });
  for (const one of waiting) {
    expect(one.speed).toBeLessThan(0.05);
    expect(Math.hypot(one.x - car.x, one.z - car.z)).toBeLessThan(15);
  }
  for (const { speed } of run(6)) expect(speed).toBeGreaterThan(4);
});

test("a car of the player that only passes on the other side does not stop them", () => {
  const { loop, run } = create();
  const { x, z } = loop.at(30);
  const cars = run(60, { car: { x, z: z - CAR.width - 0.3, heading: -Math.PI / 2 } });
  expect(cars[0]!.driven).toBeGreaterThan(250);
});

/** Counts how often a car is suddenly somewhere else. */
function jumps(run: ReturnType<typeof create>["run"], others: Parameters<typeof run>[1]) {
  const found: { from: Point; to: Point }[] = [];
  let last: readonly CarState[] = [];
  run(60, others, (cars) => {
    for (const [i, to] of cars.entries()) {
      const from = last[i];
      if (from && Math.hypot(to.x - from.x, to.z - from.z) > 1) found.push({ from, to });
    }
    last = cars;
  });
  return found;
}

test("stuck behind a parked car, they go on somewhere else, but only where nobody sees it", () => {
  const { loop, run } = create({ size: 300 });
  const car = loop.at(30);
  const person = { x: 0, z: 400 };
  const found = jumps(run, { car, person });
  expect(found.length).toBeGreaterThan(0);
  for (const { from, to } of found) {
    for (const p of [from, to]) expect(Math.hypot(p.x - person.x, p.z - person.z)).toBeGreaterThan(120);
    expect(Math.hypot(to.x - car.x, to.z - car.z)).toBeGreaterThanOrEqual(25);
  }
});

test("they stay where they are when the player is near, or looks from above", () => {
  const near = create({ size: 300 });
  const car = near.loop.at(30);
  expect(jumps(near.run, { car, person: { x: car.x, z: car.z - 100 } })).toEqual([]);
  // While driving, the player is in the car.
  expect(jumps(create({ size: 300 }).run, { car })).toEqual([]);
  expect(jumps(create({ size: 300 }).run, { car, person: { x: 0, z: 400 }, seesAll: true })).toEqual([]);
});

test("a hidden tab does not make them jump, and no time changes nothing", () => {
  const { traffic, run } = create();
  const [before] = run(10);
  const other = { car: AWAY, seesAll: false };
  const [after] = traffic.update({ seconds: 600, ...other });
  expect(Math.hypot(after!.x - before!.x, after!.z - before!.z)).toBeLessThan(2.5);
  expect(traffic.update({ seconds: 0, ...other })[0]).toEqual(after);
});

test("they stand on the ground and lean with it, and are solid where they are drawn", () => {
  const { traffic, run } = create({ world: { heightAt: (x) => 50 + 0.1 * x } });
  const [car] = run(3);
  expect(car!.heading).toBeCloseTo(Math.PI / 2, 1); // east, uphill
  expect(car!.y).toBeCloseTo(50 + 0.1 * car!.x, 6);
  expect(car!.pitch).toBeCloseTo(Math.atan(0.1), 2);
  const [solid] = traffic.colliders;
  const middle = solid!.footprint.reduce((sum, p) => sum + p.x / 4, 0);
  expect(middle).toBeCloseTo(car!.x, 6);
  expect(solid!.bottom).toBeLessThan(car!.y);
});

test("without loops there are no cars", () => {
  const traffic = createTraffic(flat, []);
  expect(traffic.colliders).toEqual([]);
  expect(traffic.update({ seconds: 1, car: AWAY, seesAll: false })).toEqual([]);
});

test("they never go on again close to the player, also if the first free place is there", () => {
  const { loop, run } = create({ size: 300 });
  const person = { x: 160, z: 0 }; // further along the same street
  const found = jumps(run, { car: loop.at(30), person });
  expect(found.length).toBeGreaterThan(0);
  for (const { to } of found) expect(Math.hypot(to.x - person.x, to.z - person.z)).toBeGreaterThan(120);
});

test("they slow down for the corners", () => {
  const { loop, run } = create();
  const speeds: number[] = [];
  run(60, {}, ([car]) => {
    const along = Math.hypot(car!.x - loop.at(50).x, car!.z - loop.at(50).z);
    if (along < 2) speeds.push(car!.speed * 3.6);
  });
  expect(speeds.length).toBeGreaterThan(0);
  expect(Math.max(...speeds)).toBeLessThan(14);
});

test("a person in the road also counts when a parked car stands beside it", () => {
  const { loop, run } = create();
  const person = loop.at(30);
  const car = { x: person.x, z: person.z - CAR.width - 0.5, heading: Math.PI / 2 };
  run(20, { person, car }, (cars) => {
    for (const one of cars) expect(metresFromCar(one, person)).toBeGreaterThan(1.5);
  });
});

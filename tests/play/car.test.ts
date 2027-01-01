import { beforeAll, expect, test } from "vitest";
import type { Collider, Point, Surface, World } from "../../src/contracts/world";
import { type Car, type CarState, createCar, type DriveIntent, driveIntent, DRIVING, PARKED } from "../../src/play/car";
import { CAR, metresFromCar, pushOut } from "../../src/play/car-body";
import { createChase } from "../../src/play/chase";
import { canEnter, placeToLeave } from "../../src/play/ride";
import { createWalker, PERSON } from "../../src/play/walk";
import { loadMockWorld } from "../../src/world/mock";

let mock: World;
beforeAll(async () => {
  mock = await loadMockWorld();
});

const GO: DriveIntent = { forward: 1, right: 0, brake: false };
const BACK: DriveIntent = { forward: -1, right: 0, brake: false };
const NOTHING: DriveIntent = { forward: 0, right: 0, brake: false };
const NORTH = { x: 0, z: 0, heading: 0 };

function box(minX: number, maxX: number, minZ: number, maxZ: number): Collider {
  const footprint = [[minX, minZ], [maxX, minZ], [maxX, maxZ], [minX, maxZ]].map(([x, z]) => ({ x: x!, z: z! }));
  return { id: "box", footprint, bottom: 0, top: 5 };
}

/** A large empty place. `climb` is the slope to the north. */
function open(colliders: Collider[] = [], climb = 0, surface: Surface = "road"): World {
  return {
    ...mock,
    bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 },
    colliders,
    heightAt: (_x, z) => -z * climb,
    surfaceAt: () => surface,
  };
}

function drive(car: Car, seconds: number, intent: DriveIntent, each?: (s: CarState) => void): CarState {
  let state = car.update(0, intent);
  for (let i = 0; i < Math.round(seconds * 60); i++) {
    state = car.update(1 / 60, intent);
    each?.(state);
  }
  return state;
}

/** Places all over the car, except the very corners, which are round. Without the code of the game. */
function placesOn({ x, z, heading }: CarState): Point[] {
  const places: Point[] = [];
  for (const front of [-1.9, -1.6, -1, -0.5, 0, 0.5, 1, 1.6, 1.9]) {
    for (const right of [-0.8, -0.5, 0, 0.5, 0.8]) {
      if (Math.abs(front) === 1.9 && Math.abs(right) === 0.8) continue;
      places.push({
        x: x + Math.sin(heading) * front + Math.cos(heading) * right,
        z: z - Math.cos(heading) * front + Math.sin(heading) * right,
      });
    }
  }
  return places;
}

test("it reaches 50 km/h on a road and less on grass, in both directions", () => {
  expect(drive(createCar(open(), NORTH), 10, GO)).toMatchObject({ speed: 14, x: 0 });
  expect(drive(createCar(open(), NORTH), 10, GO).z).toBeLessThan(-80);
  expect(drive(createCar(open([], 0, "grass"), NORTH), 10, GO).speed).toBe(DRIVING.topSpeedOnGrass);
  const back = drive(createCar(open(), NORTH), 5, BACK);
  expect(back.speed).toBe(-DRIVING.topSpeedBack);
  expect(back.z).toBeGreaterThan(10);
});

test("it turns to the right side, and does not turn while it stands still", () => {
  const right = drive(createCar(open(), NORTH), 2, { ...GO, right: 1 });
  expect(right.x).toBeGreaterThan(1);
  expect(right.heading).toBeGreaterThan(0.3);
  const left = drive(createCar(open(), NORTH), 2, { ...GO, right: -1 });
  expect(left.x).toBeCloseTo(-right.x);
  const still = drive(createCar(open(), NORTH), 2, { ...NOTHING, right: 1 });
  expect(still).toMatchObject({ x: 0, z: 0, heading: 0 });
  // Going back with the wheels to the right, the tail goes right and the nose left.
  const back = drive(createCar(open(), NORTH), 2, { ...BACK, right: 1 });
  expect(back.heading).toBeLessThan(-0.3);
  expect(back.x).toBeGreaterThan(0.5);
});

test("the back wheels roll and never slide sideways", () => {
  const rear = (s: CarState): Point => ({
    x: s.x - Math.sin(s.heading) * 1.2,
    z: s.z + Math.cos(s.heading) * 1.2,
  });
  const car = createCar(open(), NORTH);
  let before = car.update(0, GO);
  let most = 0;
  drive(car, 5, { ...GO, right: 1 }, (now) => {
    const [a, b] = [rear(before), rear(now)];
    most = Math.max(most, Math.abs((b.x - a.x) * Math.cos(now.heading) + (b.z - a.z) * Math.sin(now.heading)));
    before = now;
  });
  expect(most).toBeLessThan(0.005);
});

test("in a fast bend it is never pushed aside too hard", () => {
  const car = createCar(open(), NORTH);
  let before = drive(car, 10, GO).heading;
  drive(car, 5, { ...GO, right: 1 }, ({ heading, speed }) => {
    expect((heading - before) * 60 * speed).toBeLessThan(DRIVING.sidePush + 0.1);
    before = heading;
  });
});

test("the brake and the other direction stop it, and only then it goes back", () => {
  for (const intent of [PARKED, BACK]) {
    const car = createCar(open(), NORTH);
    const fast = drive(car, 10, GO);
    const metres = fast.z - drive(car, 14 / DRIVING.brakes, intent).z;
    expect(metres).toBeGreaterThan(11);
    expect(metres).toBeLessThan(14);
  }
  const car = createCar(open(), NORTH);
  drive(car, 10, GO);
  expect(drive(car, 3, PARKED).speed).toBe(0);
  drive(car, 3, GO);
  expect(drive(car, 10, NOTHING).speed).toBe(0);
});

test("it starts on a slope of 19% and stays there without the brake", () => {
  const car = createCar(open([], 0.19), NORTH);
  expect(drive(car, 5, NOTHING)).toMatchObject({ x: 0, z: 0, speed: 0 });
  const up = drive(car, 5, GO);
  expect(up.speed).toBeGreaterThan(8);
  expect(up.pitch).toBeCloseTo(Math.atan(0.19));
  expect(up.y).toBeCloseTo(up.z * -0.19);
  const stopped = drive(car, 8, NOTHING);
  expect(stopped.speed).toBe(0);
  expect(drive(car, 3, NOTHING).z).toBe(stopped.z);
  // Down the same slope it is quicker.
  const down = drive(createCar(open([], 0.19), { ...NORTH, heading: Math.PI }), 2, GO);
  expect(down.speed).toBeGreaterThan(up.speed / 2);
  expect(down.pitch).toBeCloseTo(-Math.atan(0.19));
});

test("off the roads, where the ground is much steeper, it can always get away", () => {
  for (const heading of [0, Math.PI]) {
    for (const climb of [0.6, 1.2]) {
      const world = open([], climb, "grass");
      const end = drive(createCar(world, { ...NORTH, heading }), 5, GO);
      expect(Math.abs(end.z)).toBeGreaterThan(5);
    }
  }
});

test("on a slope to the side, it leans", () => {
  const east = createCar(open([], 0.1), { ...NORTH, heading: Math.PI / 2 });
  // North, on its left, is higher.
  expect(east.update(0, PARKED).roll).toBeCloseTo(-Math.atan(0.1));
  expect(east.update(0, PARKED).pitch).toBeCloseTo(0);
});

test("it stops at a wall straight ahead, and can go back", () => {
  const car = createCar(open([box(-10, 10, -30, -20)]), NORTH);
  const end = drive(car, 10, GO);
  expect(end.z - CAR.length / 2).toBeCloseTo(-20, 1);
  expect(Math.abs(end.speed)).toBeLessThan(0.1);
  expect(drive(car, 2, BACK).z).toBeGreaterThan(end.z + 2);
});

test("it slides along a wall that it touches at an angle, and ends up beside it", () => {
  const car = createCar(open([box(5, 10, -500, 500)]), { ...NORTH, heading: 0.35 });
  const end = drive(car, 8, GO);
  expect(end.z).toBeLessThan(-30);
  expect(Math.abs(end.heading)).toBeLessThan(0.05);
  expect(end.x + CAR.width / 2).toBeLessThan(5.01);
});

test("there is no room for it where a wall goes through its middle", () => {
  const { bounds } = open();
  expect(pushOut(NORTH, [box(-10, 10, 0, 0.1)], bounds)).toBeUndefined();
  expect(pushOut(NORTH, [box(0, 0.1, -10, 10)], bounds)).toBeUndefined();
  expect(pushOut(NORTH, [box(-10, 10, 3, 4)], bounds)).toEqual({ place: NORTH, touched: false });
});

test("no part of it gets into a building, however it drives", () => {
  const buildings = [box(-10, -6, -14, -8), box(4, 10, -12, -5), box(-3, 1, 6, 9), box(7.5, 9, 2, 11), box(-12, 12, 14, 15)];
  // A sharp corner too.
  buildings.push({ id: "sharp", footprint: [{ x: -9, z: 0 }, { x: -4, z: 1 }, { x: -9, z: 2 }], bottom: 0, top: 5 });
  const world = { ...open(buildings), bounds: { minX: -15, maxX: 15, minZ: -20, maxZ: 15 } };
  let seed = 1;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const car = createCar(world, NORTH);
  let problems = 0;
  let touches = 0;
  let metres = 0;
  let frame = 0;
  let before: CarState = car.update(0, GO);
  for (let turn = 0; turn < 700; turn++) {
    const intent = { forward: random() < 0.65 ? 1 : -1, right: Math.round(random() * 2 - 1), brake: random() < 0.05 };
    drive(car, 0.5, intent, (state) => {
      metres += Math.hypot(state.x - before.x, state.z - before.z);
      before = state;
      if (frame++ % 3 !== 0) return; // 8 cm at most
      for (const p of placesOn(state)) {
        if (Math.abs(p.x) > 15.01 || p.z < -20.01 || p.z > 15.01) problems++;
        for (const { footprint } of buildings) {
          const depth = depthInside(p, footprint);
          if (depth > 0.01) problems++;
          if (depth > -0.02) touches++;
        }
      }
    });
  }
  expect(problems).toBe(0);
  expect(touches).toBeGreaterThan(300);
  expect(metres).toBeGreaterThan(500); // it did not get stuck
});

/** How deep a place is in an outline without dents, negative outside. */
function depthInside(p: Point, outline: readonly Point[]): number {
  const depths = outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return ((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)) / Math.hypot(b.x - a.x, b.z - a.z);
  });
  return Math.min(...depths);
}

test("it drives the same at any frame rate", () => {
  const after = (rate: number): CarState => {
    const car = createCar(open([box(3, 10, -60, -20)]), NORTH);
    let state = car.update(0, GO);
    for (let i = 0; i < rate * 4; i++) state = car.update(1 / rate, { ...GO, right: 0.1 });
    return state;
  };
  for (const rate of [30, 144]) {
    expect(after(rate).x).toBeCloseTo(after(60).x, 1);
    expect(after(rate).z).toBeCloseTo(after(60).z, 0);
  }
});

test("a small sideways push of the thumb hardly steers", () => {
  expect(driveIntent({ forward: 1, right: 0.2, run: false }, false).right).toBeCloseTo(0.04);
  expect(driveIntent({ forward: 1, right: -1, run: true }, true)).toEqual({ forward: 1, right: -1, brake: true });
});

test("only next to the car can the person get in", () => {
  expect(canEnter(NORTH, { x: 1.5, z: 0 })).toBe(true);
  expect(canEnter(NORTH, { x: 0, z: -2.9 })).toBe(true);
  expect(canEnter(NORTH, { x: 2.1, z: 0 })).toBe(false);
  expect(canEnter({ ...NORTH, heading: Math.PI / 2 }, { x: 2.9, z: 0 })).toBe(true);
});

test("the person gets out on the left, or on a side with room, and not while it moves", () => {
  const car = { ...NORTH, y: 0, speed: 0 };
  expect(placeToLeave(open(), car)!.x).toBeCloseTo(-1.2);
  const leftWall = box(-3, -1, -9, 9);
  expect(placeToLeave(open([leftWall]), car)!.x).toBeCloseTo(1.2);
  expect(Math.abs(placeToLeave(open([leftWall, box(1, 3, -9, 9)]), car)!.z)).toBeGreaterThan(2);
  const closed = [leftWall, box(1, 3, -9, 9), box(-3, 3, 2, 3), box(-3, 3, -3, -2)];
  expect(placeToLeave(open(closed), car)).toBeUndefined();
  expect(placeToLeave(open(), { ...car, speed: 3 })).toBeUndefined();
  const edge = { ...open(), bounds: { minX: -1, maxX: 50, minZ: -50, maxZ: 50 } };
  expect(placeToLeave(edge, car)!.x).toBeCloseTo(1.2);
});

test("a person put somewhere else stands there, and can walk on", () => {
  const walker = createWalker(open(), NORTH);
  const forward = { forward: 1, right: 0, run: false };
  for (let i = 0; i < 60; i++) walker.update(1 / 60, forward, 0);
  walker.placeAt({ x: 50, z: 5, heading: 0 });
  expect(walker.update(0, forward, 0)).toMatchObject({ x: 50, z: 5 });
  const { walked } = walker.update(1, forward, 0);
  expect(walked).toBeGreaterThan(1.5); // the metres go on, or the legs would stop
});

test("the view turns behind the car, but lets the player look around first", () => {
  const chase = createChase();
  const look = { heading: 0 };
  const car = { heading: 1, speed: 5 };
  const run = (seconds: number): void => {
    for (let i = 0; i < seconds * 60; i++) chase.update(1 / 60, look, car);
  };
  run(3);
  expect(look.heading).toBeCloseTo(1, 2);
  look.heading = 3;
  run(1);
  expect(look.heading).toBe(3);
  run(4);
  expect(look.heading).toBeCloseTo(1, 1);
  car.heading = 4;
  car.speed = 0;
  run(5);
  expect(look.heading).toBeCloseTo(1, 1);
});

test("the distance to the car is measured from its sides", () => {
  expect(metresFromCar(NORTH, { x: 0.5, z: 1 })).toBe(0);
  expect(metresFromCar(NORTH, { x: CAR.width / 2 + 3, z: -CAR.length / 2 - 4 })).toBeCloseTo(5);
  expect(PERSON.radius).toBeLessThan(1);
});

test("a car put somewhere else stands there, and drives on from there", () => {
  const car = createCar(open([], 0.1), NORTH);
  drive(car, 5, { ...GO, right: 1 });
  car.placeAt({ x: 50, z: -20, heading: Math.PI });
  expect(car.update(0, GO)).toMatchObject({ x: 50, z: -20, heading: Math.PI, speed: 0, steer: 0, y: 2 });
  expect(drive(car, 2, GO).z).toBeGreaterThan(-15);
});

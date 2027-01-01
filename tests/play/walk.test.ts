import { beforeAll, expect, test } from "vitest";
import type { Collider, Point, World } from "../../src/contracts/world";
import { createWalker, PERSON, RUN_SPEED, WALK_SPEED, type WalkIntent } from "../../src/play/walk";
import { loadMockWorld } from "../../src/world/mock";

const walk: WalkIntent = { forward: 1, right: 0, run: false };
const run: WalkIntent = { forward: 1, right: 0, run: true };
const FRAME = 1 / 60;
const NORTH = 0;
const EAST = Math.PI / 2;

let world: World;
beforeAll(async () => {
  world = await loadMockWorld();
});

/** Distance to a mock building, 0 inside. They are all rectangles, so this needs no game code. */
function distanceTo({ footprint }: Collider, p: Point): number {
  const [origin, along, , across] = footprint;
  if (!origin || !along || !across) throw new Error("not a rectangle");
  const outside = (end: Point): number => {
    const length = Math.hypot(end.x - origin.x, end.z - origin.z);
    const t = ((p.x - origin.x) * (end.x - origin.x) + (p.z - origin.z) * (end.z - origin.z)) / length;
    return Math.max(0, -t, t - length);
  };
  return Math.hypot(outside(along), outside(across));
}

function nearestBuilding(p: Point): number {
  return Math.min(...world.colliders.map((c) => distanceTo(c, p)));
}

/** A flat empty world with the given buildings. */
function flatWorld(...footprints: Point[][]): World {
  const colliders = footprints.map((footprint, i) => ({ id: `${i}`, footprint, bottom: 0, top: 5 }));
  return { ...world, colliders, heightAt: () => 0 };
}

function rectangle(minX: number, maxX: number, minZ: number, maxZ: number): Point[] {
  return [
    { x: minX, z: minZ },
    { x: maxX, z: minZ },
    { x: maxX, z: maxZ },
    { x: minX, z: maxZ },
  ];
}

test("nobody gets into a building, from any side, walking or running", () => {
  let arrived = 0;
  for (const { footprint } of world.colliders) {
    const centre = {
      x: footprint.reduce((sum, p) => sum + p.x, 0) / footprint.length,
      z: footprint.reduce((sum, p) => sum + p.z, 0) / footprint.length,
    };
    for (let side = 0; side < 16; side++) {
      const heading = (side / 16) * 2 * Math.PI;
      const from = { x: centre.x - Math.sin(heading) * 12, z: centre.z + Math.cos(heading) * 12 };
      if (Math.abs(from.x) > 99 || Math.abs(from.z) > 99 || nearestBuilding(from) < 1) continue;
      for (const intent of [walk, run]) {
        const walker = createWalker(world, { ...from, heading });
        let place: Point = from;
        for (let i = 0; i < 10 / FRAME; i++) {
          place = walker.update(FRAME, intent, heading);
          expect(nearestBuilding(place)).toBeGreaterThan(PERSON.radius - 0.01);
        }
        if (nearestBuilding(place) < PERSON.radius + 0.01) arrived++;
      }
    }
  }
  // Proves that the walks above really ended against a wall.
  expect(arrived).toBeGreaterThan(100);
});

test("walking into a wall at an angle slides along it", () => {
  const walker = createWalker(flatWorld(rectangle(-50, 50, -10, -5)), { x: 0, z: 0, heading: 0 });
  let place: Point = { x: 0, z: 0 };
  for (let i = 0; i < 600; i++) place = walker.update(FRAME, run, EAST / 2);
  expect(place.z).toBeCloseTo(-5 + PERSON.radius, 2);
  expect(place.x).toBeGreaterThan(25);
});

test("the inner corner of an L-shaped house stops the person", () => {
  const house = [
    { x: 0, z: 0 },
    { x: 10, z: 0 },
    { x: 10, z: 4 },
    { x: 4, z: 4 },
    { x: 4, z: 10 },
    { x: 0, z: 10 },
  ];
  const walker = createWalker(flatWorld(house), { x: 9, z: 9, heading: 0 });
  let place: Point = { x: 9, z: 9 };
  for (let i = 0; i < 600; i++) place = walker.update(FRAME, run, -EAST / 2);
  expect(place.x).toBeCloseTo(4 + PERSON.radius, 1);
  expect(place.z).toBeCloseTo(4 + PERSON.radius, 1);
});

test("a gap that is too narrow cannot be entered", () => {
  const narrow = flatWorld(rectangle(-10, -0.2, -10, -5), rectangle(0.2, 10, -10, -5));
  const walker = createWalker(narrow, { x: 0, z: 0, heading: 0 });
  for (let i = 0; i < 600; i++) {
    const place = walker.update(FRAME, run, NORTH);
    for (const wall of narrow.colliders) {
      expect(distanceTo(wall, place)).toBeGreaterThan(PERSON.radius - 0.01);
    }
    expect(place.z).toBeGreaterThan(-5);
  }
});

test("two walls that close in like a wedge stop the person without letting them in", () => {
  // The walls meet at z = -10 and are 4 m apart at z = 0.
  const left = [{ x: -2, z: 0 }, { x: 0, z: -10 }, { x: -2, z: -10 }];
  const right = [{ x: 2, z: 0 }, { x: 2, z: -10 }, { x: 0, z: -10 }];
  const walker = createWalker(flatWorld(left, right), { x: 0.3, z: 2, heading: 0 });
  let place: Point = { x: 0.3, z: 2 };
  for (let i = 0; i < 600; i++) {
    place = walker.update(FRAME, run, NORTH);
    const halfGap = (place.z + 10) / 5;
    const toNearestWall = (halfGap - Math.abs(place.x)) * (10 / Math.hypot(10, 2));
    if (place.z < -0.5) expect(toNearestWall).toBeGreaterThan(PERSON.radius - 0.002);
  }
  expect(place.z).toBeLessThan(-7);
});

test("the feet stay on the ground all the way up the slope", () => {
  const walker = createWalker(world, { x: 0, z: 30, heading: 0 });
  let highest = 0;
  for (let i = 0; i < 30 / FRAME; i++) {
    const { x, y, z } = walker.update(FRAME, run, NORTH);
    expect(y).toBeCloseTo(world.heightAt(x, z), 6);
    highest = Math.max(highest, y);
  }
  expect(highest).toBeCloseTo(world.heightAt(0, -100), 6);
});

test("nobody leaves the map", () => {
  for (const heading of [0, 1, 2, 3, 4, 5, 6]) {
    const walker = createWalker(world, { x: 60, z: 60, heading });
    for (let i = 0; i < 60 / FRAME; i++) {
      const { x, z } = walker.update(FRAME, run, heading);
      expect(Math.max(Math.abs(x), Math.abs(z))).toBeLessThanOrEqual(100 - PERSON.radius);
    }
  }
});

test.each([30, 60, 144])("at %i frames per second the person covers the same distance", (rate) => {
  for (const [intent, speed] of [[walk, WALK_SPEED], [run, RUN_SPEED]] as const) {
    const walker = createWalker(world, { x: 60, z: 90, heading: 0 });
    let z = 90;
    for (let i = 0; i < rate * 10; i++) z = walker.update(1 / rate, intent, NORTH).z;
    expect(90 - z).toBeGreaterThan(speed * 9.9);
    expect(90 - z).toBeLessThan(speed * 10.01);
  }
});

test("directions follow the camera, and diagonals are not faster", () => {
  const go = (intent: WalkIntent, view: number): Point => {
    const walker = createWalker(flatWorld(), { x: 0, z: 0, heading: 0 });
    let place: Point = { x: 0, z: 0 };
    for (let i = 0; i < 120; i++) place = walker.update(FRAME, intent, view);
    return place;
  };
  expect(go(walk, NORTH).z).toBeLessThan(-2.9);
  expect(go(walk, EAST).x).toBeGreaterThan(2.9);
  expect(go({ forward: 0, right: 1, run: false }, NORTH).x).toBeGreaterThan(2.9);
  const diagonal = go({ forward: 1, right: 1, run: false }, NORTH);
  expect(Math.hypot(diagonal.x, diagonal.z)).toBeLessThanOrEqual(3.001);
});

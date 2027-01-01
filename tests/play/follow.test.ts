import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { createFollower } from "../../src/play/follow";

const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => ({ x, z }));
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** How far apart two headings are, so that 359 and 1 degrees are 2 apart. */
const apart = (a: number, b: number) => {
  const turn = Math.abs(a - b) % (2 * Math.PI);
  return Math.min(turn, 2 * Math.PI - turn);
};

test.each([
  ["north", 0, -10, 0],
  ["east", 10, 0, 90],
  ["south", 0, 10, 180],
  ["west", -10, 0, 270],
])("going %s", (_name, x, z, degrees) => {
  const follower = createFollower(points([0, 0], [x, z]));
  expect(follower.metres).toBe(10);
  const middle = follower.at(5);
  expect(middle.x).toBeCloseTo(x / 2);
  expect(middle.z).toBeCloseTo(z / 2);
  expect(middle.heading).toBeCloseTo(radians(degrees));
});

test("the length is that of all the pieces", () => {
  expect(createFollower(points([0, 0], [3, 4], [3, 14])).metres).toBeCloseTo(15);
});

test("a corner is turned gradually, from 1 m before it to 1 m after it", () => {
  // North and then east.
  const follower = createFollower(points([0, 0], [0, -10], [10, -10]));
  const degrees = [8, 9, 9.5, 10, 10.5, 11, 12].map((m) => (follower.at(m).heading * 180) / Math.PI);
  for (const [i, expected] of [0, 0, 22.5, 45, 67.5, 90, 90].entries()) {
    expect(degrees[i]).toBeCloseTo(expected);
  }
  // The place does not cut the corner.
  expect(follower.at(9.5)).toMatchObject({ x: 0, z: -9.5 });
  expect(follower.at(10)).toMatchObject({ x: 0, z: -10 });
  expect(follower.at(10.5)).toMatchObject({ x: 0.5, z: -10 });
});

test.each([
  ["from north-west to north-east", [-10, 10], [10, 10]],
  ["from north-east to north-west", [10, 10], [-10, 10]],
] as const)("a turn across north goes the short way round: %s", (_name, start, end) => {
  const follower = createFollower([
    { x: start[0], z: start[1] },
    { x: 0, z: 0 },
    { x: end[0], z: -end[1] },
  ]);
  const corner = Math.hypot(10, 10);
  // Both roads go north, 45 degrees to each side.
  expect(apart(follower.at(corner).heading, 0)).toBeLessThanOrEqual(radians(45) + 1e-9);
  for (let m = corner - 2; m <= corner + 2; m += 0.01) {
    expect(apart(follower.at(m).heading, 0)).toBeLessThanOrEqual(radians(45) + 1e-9);
  }
});

test("before the start it is the start, and after the end it is the end", () => {
  const follower = createFollower(points([1, 2], [1.1, -7.3], [20.7, -7.3]));
  expect(follower.at(-5)).toEqual(follower.at(0));
  expect(follower.at(0)).toMatchObject({ x: 1, z: 2 });
  expect(follower.at(1000)).toEqual(follower.at(follower.metres));
  expect(follower.at(Infinity)).toMatchObject({ x: 20.7, z: -7.3 });
  expect(follower.at(1000).heading).toBeCloseTo(radians(90));
});

test("a route with one point stays there", () => {
  for (const route of [points([3, 4]), points([3, 4], [3, 4], [3, 4])]) {
    const follower = createFollower(route);
    expect(follower.metres).toBe(0);
    for (const metres of [-1, 0, 1]) expect(follower.at(metres)).toEqual({ x: 3, z: 4, heading: 0 });
  }
});

test("repeated points change nothing", () => {
  const plain = createFollower(points([0, 0], [0, -10], [10, -10]));
  const repeated = createFollower(
    points([0, 0], [0, 0], [0, -10], [0, -10], [0, -10], [10, -10], [10, -10]),
  );
  expect(repeated.metres).toBe(plain.metres);
  for (let m = 0; m <= 20; m += 0.25) expect(repeated.at(m)).toEqual(plain.at(m));
});

test("very short pieces give no NaN and hardly change the direction", () => {
  // A hair to the west at the start, in the middle and at the end of a road to the east.
  const route = points([0, 0], [-1e-9, 0], [5, 0], [5 - 1e-9, 0], [10, 0], [10 - 1e-9, 0]);
  const follower = createFollower(route);
  for (let m = -1; m <= 11; m += 0.1) {
    const { x, z, heading } = follower.at(m);
    expect(Number.isFinite(x) && Number.isFinite(z)).toBe(true);
    expect(apart(heading, radians(90))).toBeLessThan(0.001);
  }
  // Many short pieces still make a direction together.
  const curve = createFollower(Array.from({ length: 2001 }, (_, i) => ({ x: i * 0.001, z: 0 })));
  expect(curve.at(1).heading).toBeCloseTo(radians(90));
  const tiny = createFollower(points([0, 0], [1e-9, 0], [1e-9, 1e-9]));
  for (const m of [0, 1e-9, 1]) expect(Number.isFinite(tiny.at(m).heading)).toBe(true);
});

test("an empty route gives a clear error", () => {
  expect(() => createFollower([])).toThrow("at least one point");
});

test("changing the route afterwards changes nothing", () => {
  const route = points([0, 0], [10, 0]);
  const follower = createFollower(route);
  route.push({ x: 10, z: 50 });
  expect(follower.at(100)).toMatchObject({ x: 10, z: 0 });
});

test("a long route in steps of 1 cm has no jump in place or heading", () => {
  // Turns to all sides, with pieces from 0.5 to 20 m.
  const route: Point[] = [{ x: 0, z: 0 }];
  for (let i = 1; i <= 60; i++) {
    const { x, z } = route.at(-1)!;
    const angle = i * i * 0.7;
    const length = 0.5 + ((i * 7.3) % 19.5);
    route.push({ x: x + length * Math.sin(angle), z: z - length * Math.cos(angle) });
  }
  const follower = createFollower(route);
  expect(follower.metres).toBeGreaterThan(400);

  let farthest = 0;
  let sharpest = 0;
  let before = follower.at(0);
  for (let cm = 1; cm <= follower.metres * 100; cm++) {
    const now = follower.at(cm / 100);
    farthest = Math.max(farthest, Math.hypot(now.x - before.x, now.z - before.z));
    sharpest = Math.max(sharpest, apart(now.heading, before.heading));
    before = now;
  }
  expect(farthest).toBeLessThan(0.0101);
  expect(sharpest).toBeLessThan(radians(4));
});

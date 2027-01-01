import { expect, test } from "vitest";
import type { Point, Road } from "../../src/contracts/world";
import { createLoop, findLoop } from "../../src/play/loop";

/** A block of 60 by 60 m, driven with the clock: north side to the east. It starts in the middle of it. */
const SQUARE: Point[] = [[0, 0], [30, 0], [30, 60], [-30, 60], [-30, 0], [0, 0]].map(([x, z]) => ({ x: x!, z: z! }));
const loop = createLoop(SQUARE);
const places = Array.from({ length: Math.floor(loop.metres / 0.25) }, (_, i) => loop.at(i * 0.25));
const MAX_STEER = 0.62;

test("it goes round once, a little shorter than the line, because a car cuts the corners", () => {
  expect(loop.metres).toBeGreaterThan(225);
  expect(loop.metres).toBeLessThan(240);
  for (const { x, z } of places) {
    const toLine = Math.min(Math.abs(Math.abs(x) - 30), Math.abs(z), Math.abs(z - 60));
    expect(toLine).toBeLessThan(1.5);
  }
});

test("places go on after a lap, also backwards, without a jump where it closes", () => {
  for (const along of [0, 17.3, 100]) {
    const place = loop.at(along);
    for (const lap of [-1, 1, 3]) {
      const again = loop.at(along + lap * loop.metres);
      expect(again.x).toBeCloseTo(place.x, 6);
      expect(again.z).toBeCloseTo(place.z, 6);
    }
  }
  const before = loop.at(-0.25);
  const after = loop.at(0);
  const jump = Math.hypot(after.x - before.x, after.z - before.z);
  expect(jump).toBeLessThan(0.5);
  expect(Math.abs(after.z - before.z)).toBeLessThan(0.05);
});

test("the car points where it goes, and its wheels turn no more than those of the player", () => {
  expect(loop.at(10).heading).toBeCloseTo(Math.PI / 2, 2); // east
  for (const [i, place] of places.entries()) {
    expect(Math.abs(place.steer)).toBeLessThanOrEqual(MAX_STEER);
    const turned = loop.at(i * 0.25 + 0.25).heading - place.heading;
    const short = Math.atan2(Math.sin(turned), Math.cos(turned));
    // No sharper than the front wheels allow.
    expect(Math.abs(short)).toBeLessThan((0.25 * Math.tan(MAX_STEER)) / 2.4 + 0.01);
  }
  // With the clock, so to the right.
  expect(Math.max(...places.map(({ steer }) => steer))).toBeGreaterThan(0.4);
  expect(Math.min(...places.map(({ steer }) => steer))).toBeGreaterThan(-0.3);
});

test("the turn is small on a straight road and large in a corner", () => {
  expect(loop.at(10).turn).toBeLessThan(0.05);
  expect(Math.max(...places.slice(100, 140).map(({ turn }) => turn))).toBeGreaterThan(1.1);
});

test("a loop is found along the roads, on the right side of them", () => {
  const road: Road = { id: "a", surface: "road", width: 6, points: SQUARE };
  const through = [{ x: 5, z: 0 }, { x: 30, z: 30 }, { x: 0, z: 60 }, { x: -30, z: 30 }];
  const found = findLoop({ roads: [road] }, through)!;
  const { x, z, heading } = found.at(8);
  expect(heading).toBeCloseTo(Math.PI / 2, 1);
  expect(x).toBeGreaterThan(5);
  expect(z).toBeCloseTo(1.5, 1); // south, a quarter of the width
});

test("no loop where the roads do not connect the places", () => {
  const roads: Road[] = [0, 50].map((z) => ({
    id: `${z}`, surface: "road", width: 6, points: [{ x: 0, z }, { x: 50, z }],
  }));
  expect(findLoop({ roads }, [{ x: 5, z: 0 }, { x: 5, z: 50 }])).toBeUndefined();
});

import { expect, test } from "vitest";
import { hearBell } from "../../src/play/bell";

const TOWER = { x: 10, z: 20 };
const EAST = Math.PI / 2;

test("the bell is louder near the tower, and never silent", () => {
  const volumes = [0, 5, 20, 60, 120, 400].map((metres) => hearBell(TOWER, { x: 10 + metres, z: 20 }, 0).volume);
  expect(volumes[0]).toBe(1);
  expect(volumes[3]).toBeCloseTo(0.5);
  expect(volumes).toEqual([...volumes].sort((a, b) => b - a));
  expect(Math.min(...volumes)).toBeGreaterThan(0.3);
  expect(volumes[1]! / volumes[5]!).toBeGreaterThan(2);
});

test("it comes from the side where the tower is", () => {
  const south = { x: 10, z: 60 }; // the tower is in the north
  expect(hearBell(TOWER, south, 0).side).toBeCloseTo(0);
  expect(hearBell(TOWER, south, EAST).side).toBeCloseTo(-0.8);
  expect(hearBell(TOWER, south, -EAST).side).toBeCloseTo(0.8);
  expect(hearBell(TOWER, { x: -30, z: 20 }, 0).side).toBeCloseTo(0.8);
});

test("next to the tower the side does not jump", () => {
  expect(hearBell(TOWER, TOWER, 1)).toEqual({ volume: 1, side: 0 });
  const steps = [-1, -0.5, 0.5, 1].map((x) => hearBell(TOWER, { x: 10 + x, z: 20 }, 0).side);
  for (const [i, side] of steps.slice(1).entries()) expect(Math.abs(side - steps[i]!)).toBeLessThan(0.1);
});

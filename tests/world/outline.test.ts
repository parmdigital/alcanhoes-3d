import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { cleanOutline } from "../../tools/outline";

const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => ({ x, z }));

const RECTANGLE = points([0, 0], [10, 0], [10, 6], [0, 6]);
const L_SHAPE = points([0, 0], [10, 0], [10, 4], [4, 4], [4, 9], [0, 9]);

test("a clean outline stays as it is, in either direction", () => {
  expect(cleanOutline(RECTANGLE)).toEqual(RECTANGLE);
  const reversed = [...RECTANGLE].reverse();
  expect(cleanOutline(reversed)).toEqual(reversed);
});

test("a closed rectangle loses the repeated corner at the end", () => {
  expect(cleanOutline([...RECTANGLE, RECTANGLE[0]!])).toEqual(RECTANGLE);
});

test("repeated corners are removed", () => {
  const repeated = RECTANGLE.flatMap((corner) => [corner, { ...corner }, { ...corner }]);
  expect(cleanOutline(repeated)).toEqual(RECTANGLE);
});

test("extra corners along a straight wall are removed", () => {
  const extra = points([0, 0], [3, 0], [7, 0.04], [10, 0], [10, 6], [5, 6], [0, 6]);
  expect(cleanOutline(extra)).toEqual(RECTANGLE);
});

test("an extra corner where the list starts is removed", () => {
  const corners = points([5, 0], [10, 0], [10, 6], [0, 6], [0, 0]);
  expect(cleanOutline(corners)).toEqual(corners.slice(1));
  expect(cleanOutline([...corners, corners[0]!])).toEqual(corners.slice(1));
});

test("a corner is kept from 5 cm away from the line", () => {
  const withBump = (z: number) => points([0, 0], [5, z], [10, 0], [10, 6], [0, 6]);
  expect(cleanOutline(withBump(-0.04))).toHaveLength(4);
  expect(cleanOutline(withBump(-0.06))).toHaveLength(5);
});

test("an L-shape keeps its 6 corners", () => {
  expect(cleanOutline(L_SHAPE)).toEqual(L_SHAPE);
  expect(cleanOutline([...L_SHAPE, L_SHAPE[0]!])).toEqual(L_SHAPE);
});

test("a round wall with many corners stays round", () => {
  const circle = Array.from({ length: 200 }, (_, i) => {
    const angle = (i / 200) * 2 * Math.PI;
    return { x: 10 * Math.cos(angle), z: 10 * Math.sin(angle) };
  });
  const outline = cleanOutline(circle)!;
  expect(outline.length).toBeGreaterThan(12);
  for (const { x, z } of outline) expect(Math.hypot(x, z)).toBeCloseTo(10);
});

test("a spike with no width is removed", () => {
  const spike = points([0, 0], [10, 0], [15, 0], [10, 0], [10, 6], [0, 6]);
  expect(cleanOutline(spike)).toEqual(RECTANGLE);
});

test("the input does not change", () => {
  const input = [...RECTANGLE, RECTANGLE[0]!];
  const copy = structuredClone(input);
  cleanOutline(input);
  expect(input).toEqual(copy);
});

test.each([
  ["no corners", []],
  ["two corners", points([0, 0], [10, 0])],
  ["two different corners, repeated", points([0, 0], [10, 0], [10, 0], [0, 0])],
  ["all corners on one line", points([0, 0], [5, 0], [10, 0], [20, 0])],
  ["an area under 4 square metres", points([0, 0], [1.9, 0], [1.9, 2], [0, 2])],
  ["a NaN", [...RECTANGLE, { x: NaN, z: 3 }]],
  ["an infinite coordinate", [...RECTANGLE, { x: 0, z: -Infinity }]],
])("not usable: %s", (_name, corners) => {
  expect(cleanOutline(corners)).toBeUndefined();
});

test("exactly 4 square metres is usable", () => {
  expect(cleanOutline(points([0, 0], [2, 0], [2, 2], [0, 2]))).toHaveLength(4);
});

import * as THREE from "three";
import { expect, test } from "vitest";
import { createHeightAt, type HeightGrid } from "../../src/world/height-grid";

// 3 columns and 2 rows, 2 metres apart. West to east, then north to south.
const GRID: HeightGrid = {
  x: 10,
  z: -20,
  spacing: 2,
  columns: 3,
  rows: 2,
  heights: [100, 101, 103, 104, 110, 90],
};

test("the grid points have their own heights", () => {
  const heightAt = createHeightAt(GRID);
  const found = [-20, -18].flatMap((z) => [10, 12, 14].map((x) => heightAt(x, z)));
  expect(found).toEqual(GRID.heights);
});

test("each triangle of a square is flat", () => {
  // Only the south-east corner is high, so the north-west triangle must stay level.
  const heightAt = createHeightAt({ x: 0, z: 0, spacing: 1, columns: 2, rows: 2, heights: [0, 0, 0, 8] });
  expect(heightAt(0.25, 0.25)).toBeCloseTo(0);
  expect(heightAt(0.5, 0.5)).toBeCloseTo(0); // on the line between the triangles
  expect(heightAt(0.75, 0.75)).toBeCloseTo(4);
  expect(heightAt(1, 0.5)).toBeCloseTo(4);
});

test.each([
  ["north", 11, -500, 100.5],
  ["south", 11, 500, 107],
  ["west", -500, -19, 102],
  ["east", 500, -19, 96.5],
  ["the north-west corner", -500, -500, 100],
  ["the south-east corner", 500, 500, 90],
])("outside the grid it is the nearest edge: %s", (_name, x, z, height) => {
  expect(createHeightAt(GRID)(x, z)).toBeCloseTo(height);
});

test.each([
  ["too few heights", { heights: [1, 2, 3, 4, 5] }, "needs 6 heights, not 5"],
  ["too many heights", { heights: [1, 2, 3, 4, 5, 6, 7] }, "needs 6 heights, not 7"],
  ["one column", { columns: 1, rows: 6 }, "at least 2 columns and 2 rows, not 1 x 6"],
  ["one row", { columns: 6, rows: 1 }, "at least 2 columns and 2 rows, not 6 x 1"],
  ["a NaN height", { heights: [1, 2, 3, 4, NaN, 6] }, "column 1, row 1 is NaN"],
  ["an infinite height", { heights: [1, 2, -Infinity, 4, 5, 6] }, "column 2, row 0 is -Infinity"],
  ["no spacing", { spacing: 0 }, "spacing 0"],
])("a wrong grid gives a clear error: %s", (_name, change, message) => {
  expect(() => createHeightAt({ ...GRID, ...change })).toThrow(message);
});

test("it matches a bumpy ground drawn by three.js within 1 mm", () => {
  const columns = 13;
  const rows = 9;
  const spacing = 2.5;
  const width = (columns - 1) * spacing;
  const depth = (rows - 1) * spacing;
  const heights = Array.from({ length: columns * rows }, (_, i) => 60 + 3 * Math.sin(i * 12.9898));
  const heightAt = createHeightAt({ x: -width / 2, z: -depth / 2, spacing, columns, rows, heights });

  // Laid flat in the same way as the ground in src/world/mock.ts.
  const geometry = new THREE.PlaneGeometry(width, depth, columns - 1, rows - 1);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) position.setY(i, heights[i]!);
  const ground = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());

  const down = new THREE.Vector3(0, -1, 0);
  for (let i = 1; i <= 2000; i++) {
    // Spread evenly over the ground, without a pattern that follows the squares.
    const x = (((i * 0.7548776662) % 1) - 0.5) * width;
    const z = (((i * 0.5698402909) % 1) - 0.5) * depth;
    const [hit] = new THREE.Raycaster(new THREE.Vector3(x, 100, z), down).intersectObject(ground);
    expect(hit, `no ground at ${x}, ${z}`).toBeDefined();
    expect(Math.abs(hit!.point.y - heightAt(x, z)), `at ${x}, ${z}`).toBeLessThan(0.001);
  }
});

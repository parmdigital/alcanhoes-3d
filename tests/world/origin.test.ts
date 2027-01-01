import { expect, test } from "vitest";
import { gameToGrid, gridToGame, ORIGIN } from "../../src/contracts/origin";

test("the village centre is the origin of the game", () => {
  const { x, z } = gridToGame(-45306, -41221);
  expect(x).toBeCloseTo(0);
  expect(z).toBeCloseTo(0);
});

test("east is positive x and south is positive z", () => {
  expect(gridToGame(ORIGIN.easting + 10, ORIGIN.northing).x).toBe(10);
  expect(gridToGame(ORIGIN.easting, ORIGIN.northing - 10).z).toBe(10);
});

test("converting there and back gives the same place", () => {
  const { x, z } = gridToGame(-45500, -41000);
  expect(gameToGrid(x, z)).toEqual({ easting: -45500, northing: -41000 });
});

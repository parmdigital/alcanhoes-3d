import { expect, test } from "vitest";
import { minimapPosition } from "../../src/ui/minimap-view";

// A map of 200 pixels that shows 100 metres: 2 pixels per metre, and the edge is 50 metres away.
const PLAYER = { x: 30, z: -20 };
const at = (east: number, south: number) =>
  minimapPosition({ x: PLAYER.x + east, z: PLAYER.z + south }, PLAYER, 200, 100);

test("the player is in the middle", () => {
  expect(at(0, 0)).toEqual({ x: 100, y: 100, onMap: true });
});

test.each([
  ["north is up", 0, -10, 100, 80],
  ["south is down", 0, 10, 100, 120],
  ["east is right", 10, 0, 120, 100],
  ["west is left", -10, 0, 80, 100],
])("%s", (_name, east, south, x, y) => {
  expect(at(east, south)).toEqual({ x, y, onMap: true });
});

test.each([
  ["north", 0, -50, 100, 0],
  ["east", 50, 0, 200, 100],
  ["the south-west corner", -50, 50, 0, 200],
])("a place exactly on the edge is on the map: %s", (_name, east, south, x, y) => {
  expect(at(east, south)).toEqual({ x, y, onMap: true });
});

test("a place just past the edge is not on the map", () => {
  expect(at(50.01, 0)).toEqual({ x: 200, y: 100, onMap: false });
});

test.each([
  ["north", 0, -400, 100, 0],
  ["south", 0, 400, 100, 200],
  ["east", 400, 0, 200, 100],
  ["west", -400, 0, 0, 100],
  ["north-east", 400, -400, 200, 0],
  ["mostly east, a little south", 400, 100, 200, 125],
  ["mostly north, a little west", -100, -400, 75, 0],
])("a far place goes to the edge in its direction: %s", (_name, east, south, x, y) => {
  expect(at(east, south)).toEqual({ x, y, onMap: false });
});

test("the size of the map and the metres it shows set the scale", () => {
  const place = { x: 25, z: 0 };
  expect(minimapPosition(place, { x: 0, z: 0 }, 120, 200)).toEqual({ x: 75, y: 60, onMap: true });
});

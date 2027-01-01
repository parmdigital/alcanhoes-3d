import { expect, test } from "vitest";
import type { RoadData } from "../../src/world/map-file";
import { correctRoads } from "../../tools/corrections";

const road: RoadData = {
  id: "w1",
  name: "Rua",
  surface: "road",
  width: 5,
  estimated: ["surface", "width"],
  points: [[0, 0], [10, 0]],
};
const correction = { id: "w1", was: [[0, 0], [10, 0]], width: 3.5, points: [[0, 1], [5, 1.5], [10, 1]] } as const;

test("a correction changes the line and the width, and nothing else", () => {
  const other = { ...road, id: "w2" };
  expect(correctRoads([road, other], [correction])).toEqual([
    { ...road, width: 3.5, estimated: ["surface"], points: [[0, 1], [5, 1.5], [10, 1]] },
    other,
  ]);
});

test("a road that changed on the map, or is gone, must be measured again", () => {
  const moved: RoadData = { ...road, points: [[0, 0], [10, 0.01]] };
  expect(() => correctRoads([moved], [correction])).toThrow("w1");
  expect(() => correctRoads([{ ...road, id: "w2" }], [correction])).toThrow("w1");
});

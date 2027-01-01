import { expect, test } from "vitest";
import { createQualityChooser, type Quality, type QualityChooser } from "../../src/play/quality";

/** Runs at a steady rate and returns the last level. */
function run(chooser: QualityChooser, fps: number, seconds: number): Quality {
  let level = chooser.frame(NaN); // ignored: it only reads the level
  for (let i = 0; i < Math.round(fps * seconds); i++) level = chooser.frame(1000 / fps);
  return level;
}

test.each<[number, Quality, Quality]>([
  [60, "low", "high"],
  [60, "medium", "high"],
  [60, "high", "high"],
  [40, "low", "low"],
  [40, "medium", "medium"],
  [40, "high", "high"],
  [20, "low", "low"],
  [20, "medium", "low"],
  [20, "high", "low"],
])("a steady %i frames per second from %s ends at %s", (fps, start, end) => {
  expect(run(createQualityChooser(start), fps, 60)).toBe(end);
});

test("it goes down one level after 3 seconds, and measures again before the next", () => {
  const chooser = createQualityChooser("high");
  expect(run(chooser, 20, 2.9)).toBe("high");
  expect(run(chooser, 20, 0.2)).toBe("medium");
  expect(run(chooser, 20, 2.7)).toBe("medium");
  expect(run(chooser, 20, 0.3)).toBe("low");
});

test("it goes up one level after 10 seconds, and measures again before the next", () => {
  const chooser = createQualityChooser("low");
  expect(run(chooser, 60, 9.9)).toBe("low");
  expect(run(chooser, 60, 0.2)).toBe("medium");
  expect(run(chooser, 60, 9.7)).toBe("medium");
  expect(run(chooser, 60, 0.3)).toBe("high");
});

test.each([
  ["down", 26, "low"],
  ["not down", 28, "medium"],
  ["not up", 54, "medium"],
  ["up", 56, "high"],
])("close to the limits it goes %s at %i frames per second", (_name, fps, end) => {
  expect(run(createQualityChooser("medium"), fps, 11)).toBe(end);
});

test("one long pause changes nothing", () => {
  const chooser = createQualityChooser("high");
  run(chooser, 60, 5);
  expect(chooser.frame(60_000)).toBe("high");
  expect(run(chooser, 60, 5)).toBe("high");
});

test("a pause does not count as time on a fast device either", () => {
  const chooser = createQualityChooser("low");
  run(chooser, 60, 5);
  expect(chooser.frame(60_000)).toBe("low");
  expect(run(chooser, 60, 4.9)).toBe("low");
  expect(run(chooser, 60, 0.2)).toBe("medium");
});

test.each([0, -16, NaN, Infinity, 251])("a frame of %d ms is ignored", (duration) => {
  const chooser = createQualityChooser("medium");
  for (let i = 0; i < 1000; i++) expect(chooser.frame(duration)).toBe("medium");
  expect(run(chooser, 20, 3.1)).toBe("low");
});

test("a slow moment that is too short does not count", () => {
  const chooser = createQualityChooser("high");
  run(chooser, 60, 5);
  expect(run(chooser, 20, 1)).toBe("high");
  expect(run(chooser, 60, 5)).toBe("high");
});

test("a device that is fast on medium but slow on high does not jump back and forth", () => {
  const chooser = createQualityChooser("medium");
  const levels: Quality[] = ["medium"];
  let level: Quality = "medium";
  for (let ms = 0; ms < 120_000; ) {
    const duration = level === "high" ? 50 : 1000 / 60;
    ms += duration;
    level = chooser.frame(duration);
    if (level !== levels.at(-1)) levels.push(level);
  }
  expect(levels).toEqual(["medium", "high", "medium"]);
});

test("a level that was too slow once is never used again", () => {
  const chooser = createQualityChooser("high");
  expect(run(chooser, 20, 3.1)).toBe("medium");
  expect(run(chooser, 60, 60)).toBe("medium");
  expect(run(chooser, 20, 3.1)).toBe("low");
  expect(run(chooser, 60, 60)).toBe("low");
});

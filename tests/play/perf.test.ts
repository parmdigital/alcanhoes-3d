import { expect, test } from "vitest";
import { createPerfMeter, type PerfMeter } from "../../src/ui/perf";

function run(meter: PerfMeter, fps: number, seconds: number): void {
  for (let i = 0; i < fps * seconds; i++) meter.frame(1000 / fps, 143, 120_000);
}

test.each([60, 30])("a steady %i frames per second", (fps) => {
  const meter = createPerfMeter();
  run(meter, fps, 3);
  expect(meter.text()).toBe(`${fps} fps | 143 draw calls | 120,000 triangles`);
});

test("before the first frame there is no data", () => {
  expect(createPerfMeter().text()).toBe("-- fps | -- draw calls | -- triangles");
});

test("the rate is right before a full second has passed", () => {
  const meter = createPerfMeter();
  run(meter, 60, 0.1);
  expect(meter.text()).toContain("60 fps");
});

test("one long pause shows as a low rate and is forgotten a second later", () => {
  const meter = createPerfMeter();
  run(meter, 60, 2);
  meter.frame(5000, 143, 120_000);
  expect(meter.text()).toContain("0 fps");
  expect(meter.text()).not.toContain("60 fps");
  run(meter, 60, 1.1);
  expect(meter.text()).toContain("60 fps");
});

test("a short pause counts by its time, not as one frame among many", () => {
  const meter = createPerfMeter();
  run(meter, 60, 2);
  meter.frame(500, 143, 120_000);
  // 30 frames in half a second, and then one frame in the other half.
  expect(meter.text()).toContain("31 fps");
});

test("only the last second counts when the rate changes", () => {
  const meter = createPerfMeter();
  run(meter, 60, 2);
  run(meter, 30, 1.1);
  expect(meter.text()).toContain("30 fps");
});

test("draw calls and triangles come from the latest frame", () => {
  const meter = createPerfMeter();
  meter.frame(20, 10, 1000);
  meter.frame(20, 0, 2500);
  expect(meter.text()).toBe("50 fps | 0 draw calls | 2,500 triangles");
});

test.each([0, -5, NaN, Infinity])("a duration of %d never breaks the text", (duration) => {
  const meter = createPerfMeter();
  meter.frame(duration, NaN, Infinity);
  expect(meter.text()).toBe("-- fps | -- draw calls | -- triangles");
  run(meter, 60, 1);
  meter.frame(duration, 143, 120_000);
  expect(meter.text()).toBe("60 fps | 143 draw calls | 120,000 triangles");
});

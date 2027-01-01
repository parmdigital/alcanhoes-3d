import { expect, test } from "vitest";
import type { Surface } from "../../src/contracts/world";
import { createFootsteps } from "../../src/play/steps";
import { RUN_SPEED, WALK_SPEED } from "../../src/play/walk";

/** Walks from 0 and returns the distance at which each step sounded. */
function walk(metres: number, speed: number, fps: number): number[] {
  const footsteps = createFootsteps();
  const frames = Math.round((metres / speed) * fps);
  const sounded: number[] = [];
  for (let i = 0; i <= frames; i++) {
    const walked = (metres * i) / frames;
    if (footsteps.frame(walked, "road")) sounded.push(walked);
  }
  return sounded;
}

test.each([
  ["walking", WALK_SPEED],
  ["running", RUN_SPEED],
])("10 m %s has the same steps at 30 and at 144 frames per second", (_name, speed) => {
  expect(walk(10, speed, 30)).toHaveLength(13);
  expect(walk(10, speed, 144)).toHaveLength(13);
});

test("there is one step every 0.75 m, when the legs are furthest apart", () => {
  walk(10, WALK_SPEED, 144).forEach((walked, i) => {
    const late = walked - (0.375 + i * 0.75);
    expect(late).toBeGreaterThan(-1e-9);
    expect(late).toBeLessThan(0.02); // about one frame of walking
  });
});

test("standing still gives no steps, even right after one", () => {
  const footsteps = createFootsteps();
  footsteps.frame(0, "road");
  for (let i = 0; i < 100; i++) expect(footsteps.frame(0, "road")).toBeUndefined();
  expect(footsteps.frame(0.4, "road")).toBe("road");
  for (let i = 0; i < 100; i++) expect(footsteps.frame(0.4, "road")).toBeUndefined();
});

test("one long frame gives one step, and the next ones are not delayed", () => {
  const footsteps = createFootsteps();
  footsteps.frame(0, "road");
  expect(footsteps.frame(5, "road")).toBe("road");
  expect(footsteps.frame(5.1, "road")).toBeUndefined();
  expect(footsteps.frame(5.7, "road")).toBe("road");
});

test("each step has the surface under the feet at that moment", () => {
  const footsteps = createFootsteps();
  const surfaces: Surface[] = ["road", "calcada", "grass", "dirt"];
  footsteps.frame(0, "road");
  expect(surfaces.map((surface, i) => footsteps.frame(0.4 + i * 0.75, surface))).toEqual(surfaces);
});

test("a change of surface without a step gives nothing", () => {
  const footsteps = createFootsteps();
  footsteps.frame(0.4, "road");
  expect(footsteps.frame(0.5, "grass")).toBeUndefined();
});

test("starting with a distance already walked gives no step", () => {
  expect(createFootsteps().frame(100, "road")).toBeUndefined();
});

test("steps go on if the distance starts again from zero", () => {
  const footsteps = createFootsteps();
  footsteps.frame(100, "road");
  expect(footsteps.frame(0, "road")).toBeUndefined();
  expect(footsteps.frame(0.4, "road")).toBe("road");
});

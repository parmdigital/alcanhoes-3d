import { expect, test } from "vitest";
import { intentFromKeys } from "../../src/play/keyboard";

test("letters and arrows do the same", () => {
  const forward = { forward: 1, right: 0, run: false };
  expect(intentFromKeys(new Set(["KeyW"]))).toEqual(forward);
  expect(intentFromKeys(new Set(["ArrowUp"]))).toEqual(forward);
  expect(intentFromKeys(new Set(["KeyW", "ArrowUp"]))).toEqual(forward);
});

test("opposite keys cancel out, and shift runs", () => {
  expect(intentFromKeys(new Set(["KeyA", "KeyD", "KeyS", "ShiftLeft"]))).toEqual({
    forward: -1,
    right: 0,
    run: true,
  });
});

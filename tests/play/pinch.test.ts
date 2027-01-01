import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { World } from "../../src/contracts/world";
import { createBirdCamera, START_DISTANCE } from "../../src/play/bird";
import { listenToPinch } from "../../src/play/pinch";

let screen: EventTarget;
let phone: EventTarget;
let active: boolean;
let isPinching: () => boolean;
let calls: number[];
const total = () => calls.reduce((sum, pixels) => sum + pixels, 0);

beforeEach(() => {
  phone = new EventTarget();
  vi.stubGlobal("window", phone);
  screen = new EventTarget();
  active = true;
  calls = [];
  isPinching = listenToPinch(
    screen as unknown as HTMLElement,
    () => active,
    (pixels) => calls.push(pixels),
  );
});
afterEach(() => vi.unstubAllGlobals());

function send(type: string, pointerId: number, x = 0, y = 0, pointerType = "touch"): void {
  screen.dispatchEvent(
    Object.assign(new Event(type), { pointerId, clientX: x, clientY: y, pointerType }),
  );
}
/** Two fingers, 100 pixels apart. */
function startPinch(): void {
  send("pointerdown", 1, 100, 300);
  send("pointerdown", 2, 200, 300);
}

test("fingers that move apart bring the camera nearer", () => {
  startPinch();
  expect(calls).toEqual([]);
  send("pointermove", 2, 240, 300);
  expect(total()).toBeLessThan(0);
});

test("fingers that come together move the camera away", () => {
  startPinch();
  send("pointermove", 1, 130, 300);
  send("pointermove", 2, 170, 300);
  expect(calls).toHaveLength(2);
  for (const pixels of calls) expect(pixels).toBeGreaterThan(0);
});

test.each([
  ["a small screen", 50],
  ["a large screen", 400],
])("twice as far apart halves the distance of the real camera, on %s", (_name, apart) => {
  const bounds = { minX: -250, maxX: 250, minZ: -250, maxZ: 250 };
  const camera = createBirdCamera({ bounds, heightAt: () => 50 } as unknown as World);
  const distance = () =>
    camera.update(0, { forward: 0, right: 0, run: false }, { heading: 0, pitch: 1 }).distance;
  const pinch = (from: number, to: number): void => {
    calls.length = 0;
    send("pointerdown", 1, 0, 0);
    send("pointerdown", 2, 0, from);
    for (let i = 1; i <= 20; i++) send("pointermove", 2, 0, from + ((to - from) * i) / 20);
    send("pointerup", 1);
    send("pointerup", 2);
    calls.forEach((pixels) => camera.zoom(pixels));
  };
  pinch(apart, 2 * apart);
  expect(distance()).toBeCloseTo(START_DISTANCE / 2);
  pinch(2 * apart, apart);
  expect(distance()).toBeCloseTo(START_DISTANCE);
});

test("moving or turning both fingers together does not zoom in the end", () => {
  startPinch();
  send("pointermove", 1, 150, 200);
  send("pointermove", 2, 250, 200);
  send("pointermove", 2, 150, 300);
  expect(total()).toBeCloseTo(0);
});

test("one finger does not zoom", () => {
  send("pointerdown", 1, 100, 300);
  send("pointermove", 1, 300, 300);
  expect(isPinching()).toBe(false);
  expect(calls).toEqual([]);
});

test("a third finger is ignored, also after another one is lifted", () => {
  startPinch();
  send("pointerdown", 3, 500, 300);
  send("pointermove", 3, 700, 300);
  expect(calls).toEqual([]);
  send("pointerup", 3);
  expect(isPinching()).toBe(true);
  send("pointerdown", 4, 500, 300);
  send("pointerup", 1);
  send("pointermove", 4, 900, 300);
  expect(isPinching()).toBe(false);
  expect(calls).toEqual([]);
});

test("a finger that is lifted and comes back elsewhere gives no jump", () => {
  startPinch();
  send("pointerup", 2);
  expect(isPinching()).toBe(false);
  send("pointermove", 1, 110, 300);
  send("pointerdown", 5, 510, 300); // now 400 pixels apart
  expect(calls).toEqual([]);
  expect(isPinching()).toBe(true);
  send("pointermove", 5, 910, 300);
  expect(total()).toBeCloseTo(-Math.LN2 * 1000);
});

test.each(["pointerup", "pointercancel", "lostpointercapture"])("%s ends the zoom", (type) => {
  startPinch();
  expect(isPinching()).toBe(true);
  send(type, 1);
  expect(isPinching()).toBe(false);
  send("pointermove", 1, 0, 300);
  send("pointermove", 2, 400, 300);
  expect(calls).toEqual([]);
});

test.each(["blur", "orientationchange"])("%s of the window ends the zoom", (type) => {
  startPinch();
  phone.dispatchEvent(new Event(type));
  expect(isPinching()).toBe(false);
  send("pointermove", 2, 400, 300); // the lost fingers do not come back
  expect(calls).toEqual([]);
  send("pointerdown", 6, 100, 300);
  send("pointerdown", 7, 200, 300);
  expect(isPinching()).toBe(true); // and new ones work
});

test("while not active it does nothing, and does not jump when it becomes active", () => {
  active = false;
  startPinch();
  send("pointermove", 2, 400, 300);
  expect(isPinching()).toBe(false);
  expect(calls).toEqual([]);
  active = true;
  send("pointermove", 2, 700, 300); // from 300 to 600 pixels apart
  expect(isPinching()).toBe(true);
  expect(total()).toBeCloseTo(-Math.LN2 * 1000);
});

test("fingers in the same place give no endless zoom", () => {
  startPinch();
  send("pointermove", 2, 100, 300);
  send("pointermove", 2, 101, 300);
  expect(calls).toHaveLength(1);
  expect(calls.every(Number.isFinite)).toBe(true);
});

test("the mouse does nothing", () => {
  send("pointerdown", 1, 100, 300, "mouse");
  send("pointerdown", 2, 200, 300);
  send("pointermove", 1, 0, 300, "mouse");
  send("pointermove", 2, 400, 300);
  expect(isPinching()).toBe(false);
  expect(calls).toEqual([]);
});

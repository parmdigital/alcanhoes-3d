import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { type Look, listenToDrag } from "../../src/play/look";
import { listenToPinch } from "../../src/play/pinch";
import { intentFromStick, STICK_RADIUS } from "../../src/play/stick";
import type { WalkIntent } from "../../src/play/walk";
import { isForStick, listenToStick, type StickPosition } from "../../src/ui/touch";

const STILL = { forward: 0, right: 0, run: false };

test("pushing up walks forward, and pushing right walks right", () => {
  const up = intentFromStick(0, -0.6 * STICK_RADIUS);
  expect(up.forward).toBeCloseTo(1);
  expect(up.right).toBeCloseTo(0);
  const right = intentFromStick(0.6 * STICK_RADIUS, 0);
  expect(right.forward).toBeCloseTo(0);
  expect(right.right).toBeCloseTo(1);
});

test("a trembling thumb does not walk", () => {
  expect(intentFromStick(3, -4)).toEqual(STILL);
  expect(intentFromStick(0, 0)).toEqual(STILL);
});

test("a small push walks slowly, a bigger one normally, and a full one runs", () => {
  const push = (part: number): WalkIntent => intentFromStick(0, -part * STICK_RADIUS);
  expect(push(0.3).forward).toBeGreaterThan(0.1);
  expect(push(0.3).forward).toBeLessThan(0.6);
  expect(push(0.7)).toMatchObject({ run: false });
  expect(push(0.7).forward).toBeCloseTo(1);
  expect(push(1)).toMatchObject({ run: true });
  // The thumb can go past the edge, but nobody runs faster than running.
  expect(push(3).forward).toBeCloseTo(1);
});

/** A screen of 800 by 400 that receives touches, without a browser. */
let screen: HTMLElement;
let phone: EventTarget;
let look: Look;
let readStick: () => WalkIntent | undefined;
let shown: StickPosition | undefined;

beforeEach(() => {
  phone = new EventTarget();
  vi.stubGlobal("window", phone);
  screen = Object.assign(new EventTarget(), {
    clientWidth: 800,
    setPointerCapture: () => {},
  }) as unknown as HTMLElement;
  look = listenToDrag(screen, 0, (event) => isForStick(event, screen));
  readStick = listenToStick(screen, (stick) => (shown = stick));
});
afterEach(() => vi.unstubAllGlobals());

function send(type: string, pointerId: number, x: number, y: number, pointerType = "touch"): void {
  const event = Object.assign(new Event(type), { pointerId, clientX: x, clientY: y, pointerType });
  screen.dispatchEvent(event);
}

test("two thumbs walk and look at the same time", () => {
  send("pointerdown", 1, 100, 300);
  send("pointerdown", 2, 600, 200);
  send("pointermove", 1, 100, 300 - STICK_RADIUS);
  expect(look.heading).toBe(0); // walking does not turn the view
  send("pointermove", 2, 700, 200);
  expect(look.heading).toBeCloseTo(0.5);
  expect(readStick()).toMatchObject({ run: true }); // looking does not stop the walk
  expect(readStick()?.forward).toBeCloseTo(1);
});

test("a thumb keeps its job when it crosses the middle of the screen", () => {
  send("pointerdown", 1, 380, 300);
  send("pointermove", 1, 480, 300);
  expect(readStick()?.right).toBeCloseTo(1);
  expect(look.heading).toBe(0);
});

test("extra fingers change nothing", () => {
  send("pointerdown", 1, 100, 300);
  send("pointerdown", 2, 600, 200);
  send("pointerdown", 3, 200, 300);
  send("pointerdown", 4, 700, 200);
  send("pointermove", 3, 200, 100);
  send("pointermove", 4, 500, 200);
  expect(readStick()).toEqual(STILL);
  expect(look.heading).toBe(0);
  send("pointerup", 3, 200, 100);
  send("pointermove", 1, 100, 240);
  expect(readStick()?.forward).toBeCloseTo(1);
});

test.each(["pointerup", "pointercancel", "lostpointercapture"])("%s stops the walk", (type) => {
  send("pointerdown", 1, 100, 300);
  send("pointermove", 1, 100, 200);
  expect(shown).toEqual({ x: 100, y: 300, dx: 0, dy: -100 });
  send(type, 1, 100, 200);
  expect(readStick()).toBeUndefined();
  expect(shown).toBeUndefined();
  send("pointerdown", 5, 100, 300); // and the next touch works
  expect(readStick()).toEqual(STILL);
});

test.each(["blur", "orientationchange"])("%s stops the walk", (type) => {
  send("pointerdown", 1, 100, 300);
  send("pointermove", 1, 100, 200);
  phone.dispatchEvent(new Event(type));
  expect(readStick()).toBeUndefined();
  send("pointermove", 1, 100, 150); // the lost finger does not come back
  expect(readStick()).toBeUndefined();
});

test.each(["pointerup", "pointercancel", "lostpointercapture"])("%s stops turning", (type) => {
  send("pointerdown", 2, 600, 200);
  send(type, 2, 600, 200);
  send("pointermove", 2, 700, 200);
  expect(look.heading).toBe(0);
  send("pointerdown", 6, 600, 200);
  send("pointermove", 6, 700, 200);
  expect(look.heading).toBeCloseTo(0.5);
});

test("the mouse turns the view from anywhere and never walks", () => {
  send("pointerdown", 1, 100, 300, "mouse");
  send("pointermove", 1, 200, 300, "mouse");
  expect(readStick()).toBeUndefined();
  expect(look.heading).toBeCloseTo(0.5);
});

test("while two fingers zoom, nothing turns or walks, and nothing jumps afterwards", () => {
  const zoomed = vi.fn<(pixels: number) => void>();
  const isPinching = listenToPinch(screen, () => true, zoomed);
  look = listenToDrag(screen, 0, (event) => isForStick(event, screen), 0.3, undefined, isPinching);
  readStick = listenToStick(screen, (stick) => (shown = stick), isPinching);

  send("pointerdown", 1, 100, 300); // on the left, where the stick is
  expect(readStick()).toBeDefined();
  send("pointerdown", 2, 600, 200);
  send("pointermove", 1, 50, 300);
  send("pointermove", 2, 700, 250);
  expect(readStick()).toBeUndefined();
  expect(shown).toBeUndefined();
  expect(look).toEqual({ heading: 0, pitch: 0.3 });
  expect(zoomed).toHaveBeenCalled();

  // One finger is lifted. The other one goes on from where it is.
  send("pointerup", 1, 50, 300);
  send("pointermove", 2, 710, 250);
  expect(look.heading).toBeCloseTo(0.05);
  expect(readStick()).toBeUndefined();
});

test("after the zoom, the finger on the left does not walk until it comes down again", () => {
  const isPinching = listenToPinch(screen, () => true, () => {});
  readStick = listenToStick(screen, () => {}, isPinching);
  send("pointerdown", 1, 100, 300);
  send("pointerdown", 2, 600, 200);
  readStick();
  send("pointerup", 2, 600, 200);
  send("pointermove", 1, 100, 200);
  expect(readStick()).toBeUndefined();
  send("pointerup", 1, 100, 200);
  send("pointerdown", 3, 100, 300);
  send("pointermove", 3, 100, 240);
  expect(readStick()?.forward).toBeCloseTo(1);
});

import { afterEach, expect, test, vi } from "vitest";
import type { World } from "../../src/contracts/world";
import {
  BIRD_PITCH,
  type BirdView,
  createBirdCamera,
  listenToKey,
  listenToWheel,
  MAX_DISTANCE,
  MIN_DISTANCE,
  MIN_HEIGHT,
  START_DISTANCE,
} from "../../src/play/bird";

const STILL = { forward: 0, right: 0, run: false };
const FORWARD = { ...STILL, forward: 1 };
const DOWN = { heading: 0, pitch: BIRD_PITCH.max };

function worldWith(heightAt: World["heightAt"] = () => 50): World {
  return { bounds: { minX: -250, maxX: 250, minZ: -250, maxZ: 250 }, heightAt } as World;
}

afterEach(() => vi.unstubAllGlobals());

test("it looks at the chosen place from above, and sees the heading at the top of the screen", () => {
  const bird = createBirdCamera(worldWith());
  bird.centre({ x: 10, z: 20 });
  const down = bird.update(0, STILL, DOWN);
  expect(down.target).toEqual({ x: 10, y: 50, z: 20 });
  expect(down.y).toBeCloseTo(50 + START_DISTANCE, 0);
  // Looking east, the camera is to the west.
  const east = bird.update(0, STILL, { heading: Math.PI / 2, pitch: 0.8 });
  expect(east.x).toBeLessThan(10 - 50);
  expect(east.z).toBeCloseTo(20);
});

test("the keys move the view to where it looks", () => {
  const move = (heading: number, intent = FORWARD): BirdView["target"] =>
    createBirdCamera(worldWith()).update(0.1, intent, { heading, pitch: 1 }).target;
  expect(move(0).z).toBeLessThan(-1); // north
  expect(move(0).x).toBeCloseTo(0);
  expect(move(Math.PI / 2).x).toBeGreaterThan(1); // east
  expect(move(0, { ...STILL, right: 1 }).x).toBeGreaterThan(1);
  const diagonal = move(0, { forward: 1, right: 1, run: false });
  expect(Math.hypot(diagonal.x, diagonal.z)).toBeCloseTo(-move(0).z);
  expect(move(0, { ...FORWARD, run: true }).z).toBeLessThan(2 * move(0).z);
});

test("it moves equally fast at any frame rate, and does not jump after a pause", () => {
  const after = (rate: number): number => {
    const bird = createBirdCamera(worldWith());
    let z = 0;
    for (let i = 0; i < rate; i++) z = bird.update(1 / rate, FORWARD, DOWN).target.z;
    return z;
  };
  expect(after(30)).toBeCloseTo(after(144));
  expect(createBirdCamera(worldWith()).update(60, FORWARD, DOWN).target.z).toBeGreaterThan(-50);
});

test("the middle of the view never leaves the village", () => {
  const bird = createBirdCamera(worldWith());
  for (let i = 0; i < 100; i++) bird.update(0.25, { ...FORWARD, right: 1 }, DOWN);
  expect(bird.update(0, STILL, DOWN).target).toMatchObject({ x: 250, z: -250 });
});

test("the zoom has limits, and the same turn back undoes it", () => {
  const bird = createBirdCamera(worldWith());
  const distance = (): number => bird.update(0, STILL, DOWN).distance;
  bird.zoom(300);
  expect(distance()).toBeGreaterThan(START_DISTANCE);
  bird.zoom(-300);
  expect(distance()).toBeCloseTo(START_DISTANCE);
  bird.zoom(1e6);
  expect(distance()).toBe(MAX_DISTANCE);
  bird.zoom(-1e6);
  expect(distance()).toBe(MIN_DISTANCE);
});

test("the camera stays above the buildings, also on a steep hill", () => {
  const heightAt = (_x: number, z: number): number => z / 2; // climbs to the south
  const bird = createBirdCamera(worldWith(heightAt));
  for (const pixels of [0, 1e6, -1e6]) {
    bird.zoom(pixels);
    for (let pitch = BIRD_PITCH.min; pitch <= BIRD_PITCH.max; pitch += 0.1) {
      const view = bird.update(0, STILL, { heading: 0, pitch });
      expect(view.y - heightAt(view.x, view.z)).toBeGreaterThanOrEqual(MIN_HEIGHT - 1e-9);
    }
  }
});

test("the wheel zooms only when the view from above is open", () => {
  const element = new EventTarget() as HTMLElement;
  let active = false;
  const zoom = vi.fn();
  listenToWheel(element, () => active, zoom);
  const turn = (deltaMode: number): Event => {
    const event = Object.assign(new Event("wheel", { cancelable: true }), { deltaY: 3, deltaMode });
    element.dispatchEvent(event);
    return event;
  };
  expect(turn(0).defaultPrevented).toBe(false);
  expect(zoom).not.toHaveBeenCalled();
  active = true;
  expect(turn(0).defaultPrevented).toBe(true);
  expect(zoom).toHaveBeenLastCalledWith(3);
  turn(1);
  expect(zoom.mock.lastCall![0]).toBeGreaterThan(30);
});

test("holding the key, or a browser shortcut with it, does not switch again", () => {
  const page = new EventTarget();
  vi.stubGlobal("window", page);
  const press = vi.fn();
  listenToKey("KeyV", press);
  const key = (extra: object): boolean =>
    page.dispatchEvent(Object.assign(new Event("keydown"), { code: "KeyV" }, extra));
  key({});
  key({ repeat: true });
  key({ ctrlKey: true });
  key({ code: "KeyB" });
  expect(press).toHaveBeenCalledTimes(1);
});

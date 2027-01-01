import { expect, test, vi } from "vitest";
import { createDetail, DETAILS, firstQuality } from "../../src/play/detail";
import type { Quality } from "../../src/play/quality";

const DAY = 86_400_000;
const PHONE = { hardwareConcurrency: 8, deviceMemory: 8 };

function create(fixed: unknown = null, device = PHONE) {
  const kept = new Map<string, string>();
  const store = { getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value) };
  const applied: Quality[] = [];
  const start = () => createDetail((quality) => applied.push(quality), fixed, device, store);
  const detail = start();
  const run = (fps: number, seconds: number, on = detail): void => {
    for (let i = 0; i < Math.round(fps * seconds); i++) on.frame(1000 / fps);
  };
  return { detail, applied, run, start };
}

test("a new visitor starts on high, and an old phone on low", () => {
  expect(firstQuality(PHONE, null, 0)).toBe("high");
  expect(firstQuality({}, null, 0)).toBe("high"); // the browser does not say
  expect(firstQuality({ hardwareConcurrency: 4 }, null, 0)).toBe("high"); // many iPhones say 4
  expect(firstQuality({ hardwareConcurrency: 2 }, null, 0)).toBe("low");
  expect(firstQuality({ hardwareConcurrency: 8, deviceMemory: 2 }, null, 0)).toBe("low");
});

test("the last level is remembered for a week, and nonsense is ignored", () => {
  const now = 1000 * DAY;
  expect(firstQuality(PHONE, `medium ${now - 6 * DAY}`, now)).toBe("medium");
  expect(firstQuality(PHONE, `medium ${now - 8 * DAY}`, now)).toBe("high");
  for (const text of ["", "medium", "ultra 5", `toString ${now}`, `low ${now + DAY}`, "low x"]) {
    expect(firstQuality(PHONE, text, now)).toBe("high");
  }
});

test("a slow device goes down step by step, stays there, and starts there the next time", () => {
  const { detail, applied, run, start } = create();
  expect(applied).toEqual(["high"]);
  run(20, 30);
  expect(applied).toEqual(["high", "medium", "low"]);
  run(60, 60);
  expect(detail.quality).toBe("low");
  expect(start().quality).toBe("low");
});

test("a device that is fast enough keeps its level, and nothing is set again", () => {
  const { applied, run } = create();
  run(35, 60);
  run(60, 60);
  expect(applied).toEqual(["high"]);
});

test("the slow first seconds do not count", () => {
  const { applied, run } = create();
  run(10, 2.9);
  run(60, 10);
  expect(applied).toEqual(["high"]);
});

test("a weak device that is fast after all goes up", () => {
  const { applied, run } = create(null, { hardwareConcurrency: 2, deviceMemory: 2 });
  run(60, 30);
  expect(applied).toEqual(["low", "medium", "high"]);
});

test("a level in the address stays, whatever the speed, and is not remembered", () => {
  const { detail, applied, run } = create("medium");
  run(10, 30);
  run(60, 60);
  expect(detail.quality).toBe("medium");
  expect(applied).toEqual(["medium"]);
  const wrong = create("best");
  expect(wrong.detail.quality).toBe("high");
  wrong.run(20, 30);
  expect(wrong.detail.quality).toBe("low");
});

test("each lower level asks less of the device", () => {
  expect(DETAILS.high.pixelRatio).toBeGreaterThan(DETAILS.medium.pixelRatio);
  expect(DETAILS.medium.pixelRatio).toBeGreaterThan(DETAILS.low.pixelRatio);
  expect([DETAILS.high.shadows, DETAILS.medium.shadows, DETAILS.low.shadows]).toEqual(["full", "simple", "off"]);
});

test("a browser that keeps nothing does not stop the game", () => {
  vi.stubGlobal("localStorage", { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } });
  const detail = createDetail(() => {}, null, PHONE);
  for (let i = 0; i < 200; i++) detail.frame(50);
  expect(detail.quality).not.toBe("high");
  vi.unstubAllGlobals();
});

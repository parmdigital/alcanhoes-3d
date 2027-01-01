import { expect, test } from "vitest";
import { createClock, showHour, START_HOUR, TIMES, toDate } from "../../src/play/clock";
import { sunPosition } from "../../src/play/sun";

const FRAME = 1 / 60;
const run = (clock: ReturnType<typeof createClock>, seconds: number): void => {
  for (let i = 0; i < Math.round(seconds / FRAME); i++) clock.update(FRAME);
};

test("a day takes 24 minutes, and the next one begins after it", () => {
  const clock = createClock(23);
  run(clock, 60);
  expect(Math.min(clock.hour, 24 - clock.hour)).toBeLessThan(0.001);
  run(clock, 60);
  expect(clock.hour).toBeCloseTo(1, 2);
  run(clock, 22 * 60);
  expect(clock.hour).toBeCloseTo(23, 2);
});

test("the game starts in the afternoon, and presses go through all times in order", () => {
  const clock = createClock();
  expect(clock.hour).toBe(START_HOUR);
  const names: string[] = [];
  for (let i = 0; i < 5; i++) {
    const { hour, name } = clock.next;
    names.push(name);
    clock.jump();
    run(clock, 2.1);
    expect(clock.hour).toBeCloseTo(hour, 1);
  }
  expect(names).toEqual(["Pôr do sol", "Noite", "Manhã", "Tarde", "Pôr do sol"]);
});

test("a jump runs forward through the time in between, also past midnight", () => {
  const clock = createClock(22.5);
  clock.jump();
  let before = clock.hour;
  for (let i = 0; i < 119; i++) {
    clock.update(FRAME);
    const step = (clock.hour - before + 24) % 24;
    expect(step).toBeGreaterThan(0);
    expect(step).toBeLessThan(0.2);
    before = clock.hour;
  }
  run(clock, 0.1);
  expect(clock.hour).toBeCloseTo(TIMES[0].hour, 1);
});

test("a second press during a jump goes one further", () => {
  const clock = createClock(15.5);
  clock.jump();
  run(clock, 0.5);
  expect(clock.next.name).toBe("Noite");
  clock.jump();
  run(clock, 2.1);
  expect(clock.hour).toBeCloseTo(22, 1);
});

test("while the tab is hidden the time stands still, and it never goes back", () => {
  const clock = createClock(10);
  clock.update(3600);
  expect(clock.hour).toBeLessThan(10.01);
  const now = clock.hour;
  clock.update(-5);
  expect(clock.hour).toBe(now);
});

test("the sun rises and sets at the right time on the clock of the village, and sets in the west", () => {
  const height = (hour: number): number => sunPosition(toDate(hour)).height;
  // 22 September in Santarém: about 7:27 and 19:28, summer time.
  expect(height(7.3)).toBeLessThan(0);
  expect(height(7.6)).toBeGreaterThan(0);
  expect(height(19.35)).toBeGreaterThan(0);
  expect(height(19.6)).toBeLessThan(0);
  expect((sunPosition(toDate(19.47)).heading * 180) / Math.PI).toBeCloseTo(270, -1);
});

test("the time is shown with two digits, and never as 24:00 or 15:60", () => {
  expect(showHour(15.5)).toBe("15:30");
  expect(showHour(9)).toBe("09:00");
  expect(showHour(0.05)).toBe("00:03");
  expect(showHour(23.9999)).toBe("23:59");
  expect(showHour(24)).toBe("00:00");
  for (let minute = 0; minute < 1440; minute++) expect(showHour(minute / 60).slice(3)).toBe(String(minute % 60).padStart(2, "0"));
});

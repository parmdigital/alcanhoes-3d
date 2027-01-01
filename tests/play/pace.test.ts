import { expect, test } from "vitest";
import { type Ahead, type Bend, nextSpeed } from "../../src/play/pace";

const KMH = 1 / 3.6;
const FAST = 30 * KMH;
const LONG = 1e6;
const FRAMES = [1 / 20, 1 / 60];
const RIGHT_ANGLE = Math.PI / 2;

interface Drive {
  readonly speed?: number;
  readonly seconds: number;
  readonly frame?: number;
  readonly end?: number;
  /** Places along the route. */
  readonly bends?: readonly Bend[];
  /** The place of the back of what is in front, if anything is there at this time. */
  readonly front?: (time: number) => number | undefined;
}
interface Moment {
  readonly time: number;
  readonly at: number;
  readonly speed: number;
  /** Metres per second gained in each second. */
  readonly gain: number;
}

/** Drives a car whose front starts at 0. */
function drive({ speed = 0, seconds, frame = 1 / 60, end = LONG, bends = [], front }: Drive): Moment[] {
  const moments: Moment[] = [];
  let at = 0;
  for (let i = 1; i <= Math.round(seconds / frame); i++) {
    const wall = front?.(i * frame);
    const ahead: Ahead = {
      bends: bends.map(({ metres, turn }) => ({ metres: metres - at, turn })).filter(({ metres }) => metres > -1),
      end: end - at,
      ...(wall !== undefined && { free: wall - at }),
    };
    const next = nextSpeed(speed, frame, ahead);
    at += next * frame;
    moments.push({ time: i * frame, at, speed: next, gain: (next - speed) / frame });
    speed = next;
  }
  return moments;
}

const most = (moments: readonly Moment[]): number => Math.max(...moments.map(({ gain }) => gain));
const least = (moments: readonly Moment[]): number => Math.min(...moments.map(({ gain }) => gain));

test.each(FRAMES)("on a clear straight road it goes up gradually to 30 km/h (%d s)", (frame) => {
  const moments = drive({ seconds: 20, frame });
  expect(most(moments)).toBeLessThanOrEqual(1.5 + 1e-9);
  expect(least(moments)).toBeGreaterThanOrEqual(-1e-9);
  expect(moments.find(({ speed }) => speed >= FAST - 1e-9)!.time).toBeCloseTo(FAST / 1.5, 0);
  expect(moments.at(-1)!.speed).toBeCloseTo(FAST, 9);
});

test.each(FRAMES)("it slows gently to about 10 km/h in a right angle, then goes on (%d s)", (frame) => {
  for (const turn of [RIGHT_ANGLE, -RIGHT_ANGLE]) {
    const moments = drive({ speed: FAST, seconds: 20, frame, bends: [{ metres: 50, turn }] });
    const there = moments.find(({ at }) => at >= 50)!;
    expect(there.speed / KMH).toBeGreaterThan(9);
    expect(there.speed / KMH).toBeLessThan(11);
    expect(least(moments)).toBeGreaterThanOrEqual(-2.5 - 1e-9);
    // It does not crawl: it still goes fast 15 m before the bend.
    expect(moments.find(({ at }) => at >= 35)!.speed).toBeCloseTo(FAST, 9);
    expect(moments.at(-1)!.speed).toBeCloseTo(FAST, 9);
  }
});

test("a sharper bend is slower, but the car never stops for it", () => {
  const speeds = [0, 20, 45, 90, 135, 180].map((degrees) => {
    const bends = [{ metres: 40, turn: (degrees * Math.PI) / 180 }];
    return drive({ speed: FAST, seconds: 15, bends }).find(({ at }) => at >= 40)!.speed;
  });
  expect(speeds).toEqual([...speeds].sort((a, b) => b - a));
  expect(speeds[0]).toBeCloseTo(FAST, 9);
  expect(speeds.at(-1)).toBeGreaterThan(1);
});

test("a gentle bend with a sharp one 5 m after it: it brakes gently for both", () => {
  const bends = [
    { metres: 40, turn: 0.2 },
    { metres: 45, turn: RIGHT_ANGLE },
  ];
  const moments = drive({ speed: FAST, seconds: 20, bends });
  expect(moments.find(({ at }) => at >= 45)!.speed / KMH).toBeLessThan(11);
  expect(least(moments)).toBeGreaterThanOrEqual(-2.5 - 1e-9);
});

test.each(FRAMES)("it stops gently at the end of the route, and not before it (%d s)", (frame) => {
  const moments = drive({ seconds: 30, frame, end: 60 });
  expect(moments.at(-1)!.at).toBeCloseTo(60, 2);
  expect(Math.max(...moments.map(({ at }) => at))).toBeLessThanOrEqual(60 + 1e-9);
  expect(moments.at(-1)!.speed).toBeCloseTo(0, 2);
  expect(least(moments)).toBeGreaterThanOrEqual(-2.5 - 1e-9);
});

test.each(FRAMES)("it stops 2 m behind something, and starts again when it is gone (%d s)", (frame) => {
  const front = (time: number) => (time < 20 ? 60 : undefined);
  const moments = drive({ speed: FAST, seconds: 30, frame, front });
  const waiting = moments.filter(({ time }) => time < 20);
  expect(waiting.at(-1)!.at).toBeCloseTo(58, 2);
  expect(Math.max(...waiting.map(({ at }) => at))).toBeLessThanOrEqual(58 + 1e-9);
  expect(least(waiting)).toBeGreaterThanOrEqual(-2.5 - 1e-9);
  expect(moments.at(-1)!.speed).toBeCloseTo(FAST, 9);
  expect(most(moments)).toBeLessThanOrEqual(1.5 + 1e-9);
});

test.each(FRAMES)("something that appears too near makes it brake harder, up to 8 (%d s)", (frame) => {
  // At 30 km/h, stopping gently takes 14 m. With 10 m free, 8 m are left to stop in.
  const firm = drive({ speed: FAST, seconds: 5, frame, front: () => 10 });
  expect(least(firm)).toBeLessThan(-2.6);
  expect(least(firm)).toBeGreaterThan(-8);
  expect(firm.at(-1)!.at).toBeLessThanOrEqual(8 + 1e-9);

  const hard = drive({ speed: FAST, seconds: 5, frame, front: () => 5 });
  expect(least(hard)).toBeCloseTo(-8, 6);
  expect(hard.at(-1)!.at).toBeLessThan(5);
  expect(hard.at(-1)!.speed).toBe(0);
});

test("with no room to brake at all, it stops dead instead of going through", () => {
  const moments = drive({ speed: FAST, seconds: 5, front: () => 1 });
  expect(Math.max(...moments.map(({ at }) => at))).toBeLessThanOrEqual(1 + 1e-9);
  expect(moments.at(-1)!.speed).toBe(0);
});

test("it never goes backwards, also with something closer than 2 m, or over it", () => {
  for (const speed of [0, 0.1, 3, FAST]) {
    for (const free of [-1, 0, 0.5, 1.9, 2, 2.1]) {
      for (const seconds of [0, 1 / 60, 1, 60]) {
        for (const end of [-1, 0, 5, LONG]) {
          const next = nextSpeed(speed, seconds, { bends: [], end, free });
          expect(next).toBeGreaterThanOrEqual(0);
          expect(next).toBeLessThanOrEqual(FAST);
        }
      }
    }
  }
  expect(nextSpeed(0, 1 / 60, { bends: [], end: LONG, free: 1 })).toBe(0);
});

test("20 and 60 frames per second give almost the same drive", () => {
  const trip = {
    seconds: 40,
    end: 150,
    bends: [{ metres: 60, turn: RIGHT_ANGLE }],
    front: (time: number) => (time < 25 ? 110 : undefined),
  };
  const [slow, smooth] = FRAMES.map((frame) => drive({ ...trip, frame })) as [Moment[], Moment[]];
  for (const [i, { time, at, speed }] of slow.entries()) {
    const other = smooth[i * 3 + 2]!;
    expect(other.time).toBeCloseTo(time, 9);
    expect(Math.abs(other.at - at)).toBeLessThan(0.5);
    expect(Math.abs(other.speed - speed)).toBeLessThan(0.3);
  }
});

test("a very long frame never makes it pass what is in front, or the end", () => {
  for (const seconds of [0.5, 2, 10, 600]) {
    for (const speed of [0, 4, FAST]) {
      for (const metres of [0, 1, 2, 3, 10, 50, 500]) {
        const free = nextSpeed(speed, seconds, { bends: [], end: LONG, free: metres });
        expect(free * seconds).toBeLessThanOrEqual(metres + 1e-9);
        const end = nextSpeed(speed, seconds, { bends: [], end: metres });
        expect(end * seconds).toBeLessThanOrEqual(metres + 1e-9);
      }
    }
  }
});

test.each([...FRAMES, 0.5])("in a line of three cars, the first stops and none touches another (%d s)", (frame) => {
  const LENGTH = 3.8;
  const cars = [40, 20, 0].map((at) => ({ at, speed: 0 })); // the front of each car
  const gaps: number[] = [];
  let fastest = 0;
  for (let time = 0; time < 60; time += frame) {
    for (const [i, car] of cars.entries()) {
      const before = cars[i - 1];
      // The first one brakes as hard as it can after 15 seconds, and goes on after 30.
      const stopped = i === 0 && time > 15 && time < 30;
      car.speed = stopped
        ? Math.max(0, car.speed - 8 * frame)
        : nextSpeed(car.speed, frame, {
            bends: [],
            end: LONG,
            ...(before && { free: before.at - LENGTH - car.at }),
          });
      car.at += car.speed * frame;
      if (before) gaps.push(before.at - LENGTH - car.at);
    }
    if (time > 29 && time < 30) for (const { speed } of cars) expect(speed).toBeLessThan(0.05);
    fastest = Math.max(fastest, cars[2]!.speed);
  }
  expect(Math.min(...gaps)).toBeGreaterThanOrEqual(2 - 1e-9);
  expect(fastest).toBeGreaterThan(5); // they really drove
  expect(cars[2]!.speed).toBeGreaterThan(5); // and went on afterwards
});

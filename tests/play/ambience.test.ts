import { expect, test } from "vitest";
import { type Ambient, createAmbience } from "../../src/play/ambience";
import { createClock } from "../../src/play/clock";

/** Always the same numbers, so that the test never fails by chance (mulberry32, public domain). */
function createRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BELL = { volume: 0.7, side: -0.4 };

function listen(from: number, hours: number, frame = 1 / 60) {
  const heard: { sound: Ambient; hour: number; volume: number; side: number }[] = [];
  let hour = from;
  const ambience = createAmbience((sound, volume, side) => heard.push({ sound, hour, volume, side }), createRandom(5));
  for (let i = 0; i <= Math.round((hours * 60) / frame); i++) {
    hour = (from + (i * frame) / 60) % 24;
    ambience.frame(frame, hour, BELL);
  }
  const count = (sound: Ambient) => heard.filter((h) => h.sound === sound).length;
  return { heard, count };
}

test("in one day, the bell strikes once at each hour from 7 to 22", () => {
  const { heard } = listen(0.5, 24);
  const bells = heard.filter(({ sound }) => sound === "bell");
  expect(bells.map(({ hour }) => Math.floor(hour))).toEqual(Array.from({ length: 16 }, (_, i) => i + 7));
  for (const { hour, volume, side } of bells) {
    expect(hour % 1).toBeLessThan(0.01);
    expect({ volume, side }).toEqual(BELL); // as it sounds where the player is
  }
});

test("birds sing by day, most in the morning, and crickets at night", () => {
  const { heard } = listen(0, 24);
  for (const { sound, hour } of heard) {
    if (sound === "bird") expect(hour > 6.4 && hour < 19.6).toBe(true);
    if (sound === "cricket") expect(hour >= 20 || hour < 6).toBe(true);
  }
  const morning = listen(7, 3);
  const afternoon = listen(13, 3);
  expect(morning.count("bird")).toBeGreaterThan(1.5 * afternoon.count("bird"));
  expect(afternoon.count("bird")).toBeGreaterThan(10);
  expect(listen(21, 1).count("cricket")).toBeGreaterThan(40);
});

test("it sounds equally often at any frame rate", () => {
  const slow = listen(8, 2.5, 1 / 20).count("bird");
  const fast = listen(8, 2.5, 1 / 120).count("bird");
  expect(slow / fast).toBeGreaterThan(0.6);
  expect(slow / fast).toBeLessThan(1.6);
});

test("volume and side stay within their limits, and change", () => {
  const birds = listen(7, 4).heard.filter(({ sound }) => sound === "bird");
  for (const { volume, side } of birds) {
    expect(volume).toBeGreaterThanOrEqual(0.3);
    expect(volume).toBeLessThanOrEqual(1);
    expect(Math.abs(side)).toBeLessThanOrEqual(0.8);
  }
  expect(new Set(birds.map(({ side }) => side)).size).toBeGreaterThan(5);
});

test.each([30, 60, 144])("a jump to another hour is silent at %i pictures per second", (fps) => {
  const heard: Ambient[] = [];
  const ambience = createAmbience((sound) => heard.push(sound), () => 0);
  const clock = createClock(9.9);
  clock.update(0);
  ambience.frame(0, clock.hour, BELL);
  for (let press = 0; press < 4; press++) {
    heard.length = 0;
    clock.jump();
    for (let i = 0; i < 1.95 * fps; i++) {
      clock.update(1 / fps);
      ambience.frame(1 / fps, clock.hour, BELL);
    }
    expect(heard).toEqual([]);
    for (let i = 0; i < 0.1 * fps; i++) {
      clock.update(1 / fps);
      ambience.frame(1 / fps, clock.hour, BELL);
    }
    expect(heard).not.toContain("bell");
  }
});

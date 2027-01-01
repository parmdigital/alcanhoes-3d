import { expect, test } from "vitest";
import { bellSound, birdSound, cricketSound, engineSound } from "../../src/play/made-sounds";

const RATE = 44100;
const loudest = (samples: Float32Array) => samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
const closed: [string, Float32Array][] = [
  ...[0, 1, 2, 3, 4, 5].map((v): [string, Float32Array] => [`bird ${v}`, birdSound(RATE, v)]),
  ...[0, 1, 2].map((v): [string, Float32Array] => [`cricket ${v}`, cricketSound(RATE, v)]),
  ["bell", bellSound(RATE)],
];
/** How often the samples go up through 0 per second: about the height of a simple sound. */
const crossings = (s: Float32Array) => s.filter((v, i) => i > 0 && v > 0 && s[i - 1]! <= 0).length / (s.length / RATE);

test.each(closed)("%s starts and ends in silence, without a click, and is as loud as allowed", (_, samples) => {
  expect(samples.every(Number.isFinite)).toBe(true);
  expect(loudest(samples)).toBeCloseTo(1, 5);
  expect(loudest(samples.slice(0, 4))).toBeLessThan(0.1);
  expect(loudest(samples.slice(-20))).toBeLessThan(0.02);
});

test("the end of the engine fits its start", () => {
  const samples = engineSound(RATE);
  expect(samples).toHaveLength(RATE);
  const steps = samples.map((v, i) => Math.abs(v - samples[(i + samples.length - 1) % samples.length]!));
  // The step from the last sample to the first one is like the others.
  expect(steps[0]).toBeLessThanOrEqual(loudest(steps.slice(1)));
  const middle = samples.reduce((sum, v) => sum + v, 0) / samples.length;
  expect(Math.abs(middle)).toBeLessThan(0.01);
});

test("the variants are different, and birds and crickets sound high", () => {
  const birds = closed.filter(([name]) => name.startsWith("bird")).map(([, s]) => s);
  expect(new Set(birds.map((s) => s.slice(0, 3000).join())).size).toBe(6);
  for (const s of birds) {
    expect(crossings(s)).toBeGreaterThan(1500);
    expect(crossings(s)).toBeLessThan(5000);
  }
  expect(crossings(cricketSound(RATE, 0))).toBeGreaterThan(2000);
});

test("the bell fades away slowly", () => {
  const bell = bellSound(RATE);
  const at = (second: number) => loudest(bell.slice(second * RATE, (second + 0.2) * RATE));
  expect(at(0)).toBeGreaterThan(at(1));
  expect(at(1)).toBeGreaterThan(at(3));
  expect(at(1)).toBeGreaterThan(0.1);
});

test("a sound is equally long at any sample rate", () => {
  for (const make of [engineSound, bellSound, (r: number) => birdSound(r, 1), (r: number) => cricketSound(r, 1)]) {
    expect(make(48000).length / 48000).toBeCloseTo(make(RATE).length / RATE, 3);
  }
});

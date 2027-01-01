import { describe, expect, test } from "vitest";
import type { Surface } from "../../src/contracts/world";
import { footstepSound } from "../../src/play/step-sound";

const SURFACES: Surface[] = ["road", "calcada", "grass", "dirt"];
const SEEDS = [0, 1, 2, 3, 12345];

const loudest = (samples: Float32Array) => samples.reduce((max, s) => Math.max(max, Math.abs(s)), 0);

/** Share of the sound above 2000 Hz, from 0 to 1, measured every 50 Hz up to 10 000 Hz. */
function highShare(samples: Float32Array, sampleRate: number): number {
  let high = 0;
  let all = 0;
  for (let hertz = 50; hertz <= 10_000; hertz += 50) {
    // Goertzel's method: the same as comparing with a sine and a cosine at this pitch, but with one
    // multiplication per sample. Working out a sine for each sample made this test slow.
    const turn = 2 * Math.cos((2 * Math.PI * hertz) / sampleRate);
    let last = 0;
    let beforeLast = 0;
    for (const sample of samples) {
      const next = sample + turn * last - beforeLast;
      beforeLast = last;
      last = next;
    }
    const energy = last * last + beforeLast * beforeLast - turn * last * beforeLast;
    all += energy;
    if (hertz > 2000) high += energy;
  }
  return high / all;
}

const average = (surface: Surface, sampleRate: number) =>
  SEEDS.reduce((sum, seed) => sum + highShare(footstepSound(surface, sampleRate, seed), sampleRate), 0) /
  SEEDS.length;

describe.each([44_100, 48_000])("at %i samples per second", (sampleRate) => {
  test.each(SURFACES)("%s is short, within the limits and silent at both ends", (surface) => {
    for (const seed of SEEDS) {
      const samples = footstepSound(surface, sampleRate, seed);
      expect(samples.length / sampleRate).toBeGreaterThan(0.05);
      expect(samples.length / sampleRate).toBeLessThanOrEqual(0.25);
      expect(samples.every(Number.isFinite)).toBe(true);
      expect(loudest(samples)).toBeLessThanOrEqual(1);
      expect(loudest(samples)).toBeGreaterThan(0.3);

      expect(samples[0]).toBeCloseTo(0, 10);
      expect(samples.at(-1)).toBeCloseTo(0, 10);
      // No click: it grows from silence, and the last millisecond is almost silent.
      expect(loudest(samples.slice(0, 3))).toBeLessThan(0.1);
      expect(loudest(samples.slice(-sampleRate / 1000))).toBeLessThan(0.01);
    }
  });

  test("grass and dirt have less high sound than road and calcada", () => {
    const hard = Math.min(average("road", sampleRate), average("calcada", sampleRate));
    expect(average("grass", sampleRate)).toBeLessThan(hard / 2);
    expect(average("dirt", sampleRate)).toBeLessThan(hard / 2);
  });
});

test("grass and dirt are softer than road and calcada", () => {
  const peak = (surface: Surface) => loudest(footstepSound(surface, 44_100, 1));
  const hard = Math.min(peak("road"), peak("calcada"));
  expect(peak("grass")).toBeLessThan(hard);
  expect(peak("dirt")).toBeLessThan(hard);
});

test.each(SURFACES)("%s: the same seed gives the same sound, another seed a different one", (surface) => {
  const first = footstepSound(surface, 44_100, 7);
  expect(footstepSound(surface, 44_100, 7)).toEqual(first);
  const other = footstepSound(surface, 44_100, 8);
  expect(other).not.toEqual(first);
  expect(other).toHaveLength(first.length);
});

test.each([0, -1, NaN, Infinity])("a sample rate of %d gives a clear error", (sampleRate) => {
  expect(() => footstepSound("road", sampleRate, 1)).toThrow("Wrong sample rate");
});

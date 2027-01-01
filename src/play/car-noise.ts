import type { Point } from "../contracts/world";

// All of these numbers are invented, to be tuned by ear.
/** Metres. From here on, a car is silent. */
const SILENT = 60;
/** Metres. Up to about here, a car is almost as loud as it can be. */
const NEAR = 8;
/** Metres. Nearer than this, a car is heard more and more in the middle. */
const BESIDE = 3;
/** Metres per second. Faster cars do not sound louder or higher. */
const FAST = 14;
/** How loud a car is that stands still. At FAST it is 1. */
const STANDING = 0.5;
/** At FAST, the engine sounds this many times higher than standing still. */
const HIGHEST = 2.8;

/** Where the player hears from. The heading is in radians, clockwise from north. */
export interface Ears extends Point {
  readonly heading: number;
}

export interface NoisyCar extends Point {
  /** Metres per second. Negative is backwards. */
  readonly speed: number;
}

export interface CarNoise {
  /** From 0 to 1. All the cars together are at most 1. */
  readonly volume: number;
  /** From -1 (left) to 1 (right), for a StereoPannerNode. */
  readonly side: number;
  /** How many times higher than an engine that stands still, for `playbackRate`. */
  readonly pitch: number;
}

/** The sound of the other cars, in the same order. */
export function carNoises(ears: Ears, cars: readonly NoisyCar[]): CarNoise[] {
  const noises = cars.map((car) => noiseOf(ears, car));
  const together = noises.reduce((sum, { volume }) => sum + volume, 0);
  return noises.map((noise) => ({ ...noise, volume: noise.volume / Math.max(1, together) }));
}

function noiseOf(ears: Ears, car: NoisyCar): CarNoise {
  const x = car.x - ears.x;
  const z = car.z - ears.z;
  const metres = Math.hypot(x, z);
  const fast = Math.min(1, Math.abs(car.speed) / FAST);
  // The first part is the natural fall. The second one brings it gently to exactly 0.
  const reach = (1 / Math.hypot(1, metres / NEAR)) * Math.max(0, 1 - (metres / SILENT) ** 2) ** 2;
  const right = x * Math.cos(ears.heading) + z * Math.sin(ears.heading);
  return {
    volume: reach * (STANDING + (1 - STANDING) * fast),
    // Without BESIDE, a car that passes through the middle would jump from one ear to the other.
    side: right / Math.hypot(metres, BESIDE),
    pitch: 1 + (HIGHEST - 1) * fast,
  };
}

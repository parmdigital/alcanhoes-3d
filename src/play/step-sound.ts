import type { Surface } from "../contracts/world";

interface Recipe {
  /** Seconds. At most 0.25. */
  readonly length: number;
  /** Seconds until the loudest moment. Shorter sounds harder. */
  readonly attack: number;
  /** Seconds for the sound to fall to about a third. */
  readonly decay: number;
  /** Hz. Sound below `low` and above `high` is weakened. A lower `high` is duller. */
  readonly low: number;
  readonly high: number;
  /** Loudest sample, from 0 to 1. */
  readonly peak: number;
}

// First guesses, to be tuned by ear.
const RECIPES: Readonly<Record<Surface, Recipe>> = {
  road: { length: 0.09, attack: 0.001, decay: 0.015, low: 150, high: 4500, peak: 0.8 },
  calcada: { length: 0.11, attack: 0.001, decay: 0.02, low: 250, high: 6000, peak: 0.9 },
  grass: { length: 0.2, attack: 0.012, decay: 0.05, low: 80, high: 1100, peak: 0.45 },
  dirt: { length: 0.16, attack: 0.005, decay: 0.035, low: 60, high: 900, peak: 0.55 },
};

/**
 * The samples of one footstep, made from noise, so there is no recording and no licence.
 * The same whole number as seed always gives the same sound. It plays nothing.
 */
export function footstepSound(surface: Surface, sampleRate: number, seed: number): Float32Array {
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) {
    throw new RangeError(`Wrong sample rate: ${sampleRate}`);
  }
  const recipe = RECIPES[surface];
  const random = createRandom(seed);
  // Up to 10% duller or brighter, so that two steps are not quite alike.
  const high = recipe.high * (0.9 + 0.2 * random());

  const samples = new Float32Array(Math.floor(recipe.length * sampleRate));
  const end = (samples.length - 1) / sampleRate;
  const highShare = filterShare(high, sampleRate);
  const lowShare = filterShare(recipe.low, sampleRate);
  let once = 0;
  let twice = 0;
  let rumble = 0;
  let loudest = 0;
  for (let i = 0; i < samples.length; i++) {
    // Each step moves only part of the way to the new value, which smooths out the high sound.
    once += (random() * 2 - 1 - once) * highShare;
    twice += (once - twice) * highShare;
    // Following very slowly leaves only the rumble, which is then taken away.
    rumble += (twice - rumble) * lowShare;
    const sample = (twice - rumble) * loudness(i / sampleRate, end, recipe);
    samples[i] = sample;
    loudest = Math.max(loudest, Math.abs(sample));
  }

  if (loudest > 0) {
    for (let i = 0; i < samples.length; i++) samples[i]! *= recipe.peak / loudest;
  }
  return samples;
}

/** Zero at the very start and end, so that there is no click. */
function loudness(time: number, end: number, { attack, decay }: Recipe): number {
  const rise = Math.min(1, time / attack);
  const fall = Math.exp(-Math.max(0, time - attack) / decay);
  return rise * fall * (1 - time / end);
}

/** How far a simple filter moves per sample, so that it sounds the same at any sample rate. */
function filterShare(hertz: number, sampleRate: number): number {
  return 1 - Math.exp((-2 * Math.PI * hertz) / sampleRate);
}

/** Numbers from 0 up to 1 that depend only on the seed (the public domain "mulberry32"). */
function createRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Sounds made from numbers, so there is no recording and no licence. They are provisional: the
// human may record real ones. Every function gives samples from -1 to 1. Only the engine, which goes
// on forever, does not start and end at 0.

/** How often the cylinders of the standing car fire, per second. */
const IDLE_HERTZ = 28;

/** One second of a small engine that stands still. Its end fits its start, so it can go on forever. */
export function engineSound(sampleRate: number): Float32Array {
  return make(1, sampleRate, (time) => {
    let sum = 0;
    for (let n = 1; n <= 36; n++) {
      // Half steps, because no two cylinders sound quite the same. Phones only play the high ones.
      const strength = (n % 2 === 0 ? 1 : 0.35) / n ** 0.8;
      sum += strength * Math.sin(Math.PI * n * IDLE_HERTZ * time + n * n);
    }
    return sum;
  });
}

/** A small bird: a few whistles that go up or down. Each `variant` is another song. */
export function birdSound(sampleRate: number, variant: number): Float32Array {
  const notes = 3 + (variant % 3);
  const every = 0.13 + 0.02 * (variant % 2);
  const pitch = 3100 + 350 * (variant % 4);
  return make(notes * every, sampleRate, (time) => {
    const note = Math.floor(time / every);
    const at = (time / every - note) / 0.75; // the rest is silence
    if (at >= 1) return 0;
    const from = pitch * (1 + 0.12 * Math.sin(2.4 * note + variant));
    const bend = (note + variant) % 2 === 0 ? 0.25 : -0.2;
    const turns = from * every * 0.75 * (at + (bend * at * at) / 2);
    return Math.sin(Math.PI * at) ** 2 * Math.sin(2 * Math.PI * turns);
  });
}

/** One call of a cricket: a few very short pulses. */
export function cricketSound(sampleRate: number, variant: number): Float32Array {
  const pulse = 0.032;
  return make(pulse * (3 + (variant % 2)), sampleRate, (time) => {
    const at = (time / pulse) % 1;
    return at < 0.6 ? Math.sin((Math.PI * at) / 0.6) ** 2 * Math.sin(2 * Math.PI * (4300 + 150 * variant) * time) : 0;
  });
}

// How high, how strong and how many seconds until a third is left. Bells sound so because the
// parts do not fit together as in other instruments.
const BELL_HERTZ = 520;
const BELL_PARTS = [[0.5, 0.5, 2], [1, 0.7, 1.3], [1.19, 0.6, 1], [1.5, 0.3, 0.7], [2, 1, 0.8], [2.66, 0.4, 0.4], [3.01, 0.3, 0.3], [4.1, 0.2, 0.15]] as const;

/** One stroke of an invented bell. */
export function bellSound(sampleRate: number): Float32Array {
  const length = 5;
  return make(length, sampleRate, (time) => {
    let sum = 0;
    for (const [height, strength, decay] of BELL_PARTS) {
      sum += strength * Math.exp(-time / decay) * Math.sin(2 * Math.PI * BELL_HERTZ * height * time);
    }
    return Math.min(1, time / 0.002) * (1 - time / length) * sum;
  });
}

/** As loud as possible. */
function make(seconds: number, sampleRate: number, at: (time: number) => number): Float32Array {
  const samples = new Float32Array(Math.round(seconds * sampleRate));
  let loudest = 0;
  for (let i = 0; i < samples.length; i++) {
    samples[i] = at(i / sampleRate);
    loudest = Math.max(loudest, Math.abs(samples[i]!));
  }
  for (let i = 0; i < samples.length; i++) samples[i]! /= loudest;
  return samples;
}

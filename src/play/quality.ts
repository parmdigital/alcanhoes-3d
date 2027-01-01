const LEVELS = ["low", "medium", "high"] as const;
export type Quality = (typeof LEVELS)[number];

const TOO_SLOW = { fps: 27, ms: 3_000 };
const FAST_ENOUGH = { fps: 55, ms: 10_000 };
/** A longer frame means a hidden tab or a pause, not a slow device. */
const LONGEST_FRAME_MS = 250;

export interface QualityChooser {
  /** Call once per frame with its duration in milliseconds. Returns the level to use. */
  frame(durationMs: number): Quality;
}

/** Chooses how much detail to draw. It changes nothing in the drawing: it only returns the level. */
export function createQualityChooser(start: Quality): QualityChooser {
  let level = LEVELS.indexOf(start);
  let highest = LEVELS.length - 1;
  const short = createAverage(TOO_SLOW.ms);
  const long = createAverage(FAST_ENOUGH.ms);

  function change(to: number): void {
    level = to;
    // The old frames say nothing about the new level.
    short.clear();
    long.clear();
  }

  return {
    frame(durationMs) {
      // Also false for NaN.
      if (durationMs > 0 && durationMs <= LONGEST_FRAME_MS) {
        short.add(durationMs);
        long.add(durationMs);
        const shortFps = short.fps();
        const longFps = long.fps();

        if (shortFps !== undefined && shortFps < TOO_SLOW.fps && level > 0) {
          // This level is too slow here. Never try it again, or the picture would keep changing.
          highest = level - 1;
          change(highest);
        } else if (longFps !== undefined && longFps > FAST_ENOUGH.fps && level < highest) {
          change(level + 1);
        }
      }
      return LEVELS[level]!;
    },
  };
}

/** Average frame rate of the last `windowMs`. Undefined until that much time has been measured. */
function createAverage(windowMs: number) {
  let durations: number[] = []; // oldest first
  let total = 0;
  return {
    add(durationMs: number): void {
      durations.push(durationMs);
      total += durationMs;
      // Drop old frames while the newer ones still fill the window by themselves.
      while (total - durations[0]! >= windowMs) total -= durations.shift()!;
    },
    fps(): number | undefined {
      return total >= windowMs ? (durations.length * 1000) / total : undefined;
    },
    clear(): void {
      durations = [];
      total = 0;
    },
  };
}

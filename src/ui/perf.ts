const WINDOW_MS = 1000;
const NO_DATA = "--";

export interface PerfMeter {
  /** Call once per frame. The duration is in milliseconds. */
  frame(durationMs: number, drawCalls: number, triangles: number): void;
  /** One line, for example "60 fps | 143 draw calls | 120,000 triangles". */
  text(): string;
}

/** Only receives numbers and returns text: it knows nothing about the page or three.js. */
export function createPerfMeter(): PerfMeter {
  const durations: number[] = []; // oldest first, about one second in total
  let total = 0;
  let drawCalls = NaN;
  let triangles = NaN;

  return {
    frame(durationMs, newDrawCalls, newTriangles) {
      drawCalls = newDrawCalls;
      triangles = newTriangles;
      // The first frame often has no duration yet. It must not count as infinitely fast.
      if (!Number.isFinite(durationMs) || durationMs <= 0) return;

      durations.push(durationMs);
      total = durations.reduce((sum, duration) => sum + duration, 0);
      // Drop old frames while the newer ones still fill the last second by themselves.
      while (total - durations[0]! >= WINDOW_MS) total -= durations.shift()!;
    },
    text() {
      // Frames divided by time. Averaging the rate of each frame would hide the slow ones.
      const fps = durations.length > 0 ? (durations.length * 1000) / total : NaN;
      return `${show(fps)} fps | ${show(drawCalls)} draw calls | ${show(triangles)} triangles`;
    },
  };
}

function show(value: number): string {
  // A fixed locale, so that the text is the same on every device.
  return Number.isFinite(value) ? Math.round(value).toLocaleString("en-US") : NO_DATA;
}

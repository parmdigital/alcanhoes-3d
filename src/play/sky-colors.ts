/** Colours are numbers such as 0x87b5d9. Strengths go from 0 to 1. */
export interface SkyColors {
  /** The sky straight above. */
  readonly top: number;
  /** The sky at the horizon. */
  readonly horizon: number;
  /** The colour of the sunlight. */
  readonly sun: number;
  /** Zero when the sun is below the horizon. */
  readonly sunStrength: number;
  /** The soft light from the whole sky. Never zero, so that the player can see the way at night. */
  readonly skyStrength: number;
}

interface Stop extends SkyColors {
  /** Degrees of the sun above the horizon. */
  readonly height: number;
}

// From low to high. Between two stops, everything changes evenly.
const STOPS: readonly Stop[] = [
  // Night
  { height: -18, top: 0x0a1230, horizon: 0x18234a, sun: 0xff8a4a, sunStrength: 0, skyStrength: 0.15 },
  // Dusk
  { height: -6, top: 0x24386e, horizon: 0x8d6078, sun: 0xff8a4a, sunStrength: 0, skyStrength: 0.3 },
  // Sunrise and sunset
  { height: 0, top: 0x46699f, horizon: 0xf0a468, sun: 0xff9a55, sunStrength: 0, skyStrength: 0.45 },
  // Low, warm sun
  { height: 10, top: 0x5590c8, horizon: 0xf0d6b0, sun: 0xffd3a3, sunStrength: 0.6, skyStrength: 0.7 },
  // Day
  { height: 30, top: 0x4b8fd0, horizon: 0xbfdcf0, sun: 0xfff5e6, sunStrength: 0.95, skyStrength: 0.95 },
  { height: 60, top: 0x4189d0, horizon: 0xbfdcf0, sun: 0xffffff, sunStrength: 1, skyStrength: 1 },
];

/** Takes the height of the sun in radians, as `sunPosition` in sun.ts returns it. */
export function skyColors(sunHeight: number): SkyColors {
  const degrees = (sunHeight * 180) / Math.PI;
  const next = STOPS.findIndex((stop) => stop.height > degrees);
  // Above the last stop nothing changes any more, and below the first one neither.
  const after = next === -1 ? STOPS.at(-1)! : STOPS[next]!;
  const before = next === -1 ? after : (STOPS[next - 1] ?? after);
  const t = before === after ? 0 : (degrees - before.height) / (after.height - before.height);

  return {
    top: mixColors(before.top, after.top, t),
    horizon: mixColors(before.horizon, after.horizon, t),
    sun: mixColors(before.sun, after.sun, t),
    sunStrength: mix(before.sunStrength, after.sunStrength, t),
    skyStrength: mix(before.skyStrength, after.skyStrength, t),
  };
}

function mix(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Red, green and blue are mixed on their own: mixing the whole number would give wild colours. */
function mixColors(a: number, b: number, t: number): number {
  const part = (shift: number) =>
    Math.round(mix((a >> shift) & 0xff, (b >> shift) & 0xff, t)) << shift;
  return part(16) | part(8) | part(0);
}

import type { Point } from "../contracts/world";

/** How a sound reaches the player: `volume` up to 1, and `side` from -1 (left) to 1 (right). */
export interface Heard {
  readonly volume: number;
  readonly side: number;
}

/** At this distance the bell is half as loud as at the tower. */
const HALF_METRES = 60;
/** In the whole village it can still be heard. */
const LOWEST = 0.35;
const WIDEST = 0.8;
/** Closer than this, it slowly comes from everywhere. */
const ABOVE_METRES = 15;

/** The bell is louder near the tower, and comes from where the tower is. `heading` is where the player looks. */
export function hearBell(tower: Point, { x, z }: Point, heading: number): Heard {
  const [east, south] = [tower.x - x, tower.z - z];
  const metres = Math.hypot(east, south);
  const volume = Math.max(LOWEST, 1 / (1 + metres / HALF_METRES));
  if (metres === 0) return { volume, side: 0 };
  // The part of the way to the tower that goes to the right.
  const right = (east * Math.cos(heading) + south * Math.sin(heading)) / metres;
  return { volume, side: WIDEST * right * Math.min(1, metres / ABOVE_METRES) };
}

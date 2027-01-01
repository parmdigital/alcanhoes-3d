// All of these numbers are invented, to be tuned by eye. Metres, seconds and radians.
const KMH = 1 / 3.6;
const CRUISE = 30 * KMH;
const RIGHT_ANGLE = 10 * KMH;
const GAIN = 1.5;
const LOSS = 2.5;
/** Only when there is no room to stop gently. */
const HARD_LOSS = 8;
/** Left free behind whatever is in front. */
const GAP = 2;

export interface Bend {
  /** Metres to the bend. 0 or less while the car is in it. */
  readonly metres: number;
  /** How much the road turns, in radians, to either side. 0 is straight on. */
  readonly turn: number;
}

export interface Ahead {
  /** The bends in the next 15 m or more: a sharp one may come right after an easy one. */
  readonly bends: readonly Bend[];
  /** Metres to the end of the route. */
  readonly end: number;
  /** Free metres between the front of the car and whatever is there. Missing if there is nothing. */
  readonly free?: number;
}

/**
 * The speed of a car on a route for this frame, in metres per second. Then move the car by this
 * speed times the seconds of the frame. Never negative.
 */
export function nextSpeed(speed: number, seconds: number, { bends, end, free }: Ahead): number {
  if (seconds <= 0) return speed;
  const room = Math.max(0, Math.min(end, (free ?? Infinity) - GAP));

  let wanted = Math.min(CRUISE, slowingTo(0, room, seconds));
  for (const { metres, turn } of bends) {
    wanted = Math.min(wanted, slowingTo(bendSpeed(turn), Math.max(0, metres), seconds));
  }

  // What it takes to stop in this room. More than usual only if something appeared too near.
  const needed = speed === 0 ? 0 : speed ** 2 / (2 * room);
  const loss = Math.min(HARD_LOSS, Math.max(LOSS, needed));
  const next = Math.min(speed + GAIN * seconds, Math.max(wanted, speed - loss * seconds));
  // If even that is not enough, it stops dead instead of going through what is in front.
  return Math.min(next, Math.max(0, Math.min(end, free ?? Infinity)) / seconds);
}

/**
 * The highest speed for this frame from which the car can still slow down gently to `target` within
 * these metres. It counts the metres of the frame itself, so a long frame is also safe.
 */
function slowingTo(target: number, metres: number, seconds: number): number {
  const lost = LOSS * seconds;
  return Math.max(target, Math.sqrt(lost ** 2 + 2 * LOSS * metres + target ** 2) - lost);
}

/** The same push to the side in every bend: half the turn allows 1.4 times the speed. */
function bendSpeed(turn: number): number {
  return Math.min(CRUISE, RIGHT_ANGLE * Math.sqrt(Math.PI / 2 / Math.abs(turn)));
}

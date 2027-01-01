import type { CarState } from "./car";

const TURN_SPEED = 2.5; // higher is faster
const MIN_SPEED = 1; // metres per second
/** After the player turns the view, it stays there this long. */
const SECONDS_TO_LOOK_AROUND = 1.5;

/** Turns the view gently until it looks where the car points. */
export function createChase(): {
  update(seconds: number, look: { heading: number }, car: Pick<CarState, "heading" | "speed">): void;
} {
  let last: number | undefined;
  let rest = Infinity;
  return {
    update(seconds, look, car) {
      // Somebody else turned it since the last time.
      rest = last !== undefined && look.heading !== last ? 0 : rest + seconds;
      if (rest >= SECONDS_TO_LOOK_AROUND && Math.abs(car.speed) >= MIN_SPEED) {
        const away = car.heading - look.heading;
        const turn = Math.atan2(Math.sin(away), Math.cos(away));
        look.heading += turn * (1 - Math.exp(-TURN_SPEED * seconds));
      }
      last = look.heading;
    },
  };
}

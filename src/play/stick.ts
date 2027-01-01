import type { WalkIntent } from "./walk";

/** How far the thumb can push, in CSS pixels. */
export const STICK_RADIUS = 60;

// Parts of the full push. A resting thumb always trembles a little.
const DEAD_ZONE = 0.15;
const FULL_WALK = 0.6;
const RUN = 0.9;

/** Turns the push of the thumb, in pixels from where it landed, into what the player wants. */
export function intentFromStick(dx: number, dy: number): WalkIntent {
  const length = Math.hypot(dx, dy);
  const push = length / STICK_RADIUS;
  if (push < DEAD_ZONE) return { forward: 0, right: 0, run: false };

  const speed = Math.min(1, (push - DEAD_ZONE) / (FULL_WALK - DEAD_ZONE));
  // Down the screen is positive, but forward is up.
  return { forward: (-dy / length) * speed, right: (dx / length) * speed, run: push >= RUN };
}

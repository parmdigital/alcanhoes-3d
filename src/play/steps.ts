import type { Surface } from "../contracts/world";

// Half of METRES_PER_CYCLE in character.ts, where one cycle is a step with each leg.
const METRES_PER_STEP = 0.75;
// The legs are together at 0, 0.75, 1.5... and furthest apart halfway between, when a foot lands.
const FIRST_STEP = METRES_PER_STEP / 2;

export interface Footsteps {
  /**
   * Call once per frame with `walked` of the WalkState and the surface under the feet.
   * Returns the surface if a foot touches the ground in this frame.
   */
  frame(walked: number, surface: Surface): Surface | undefined;
}

/** Decides when a footstep sounds. It plays no sound. */
export function createFootsteps(): Footsteps {
  let lastCount: number | undefined;
  return {
    frame(walked, surface) {
      // Counting from the total distance gives the same steps at any frame rate.
      const count = Math.floor((walked + FIRST_STEP) / METRES_PER_STEP);
      // Nothing on the first frame: the distance may come from before this object existed.
      const landed = lastCount !== undefined && count > lastCount;
      lastCount = count;
      return landed ? surface : undefined;
    },
  };
}

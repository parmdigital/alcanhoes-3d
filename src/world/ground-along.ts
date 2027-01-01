import type { Point } from "../contracts/world";
import type { Terrain } from "./terrain";

/** How deep walls go into the ground, so that no gap shows on a slope. */
export const FOUNDATION = 0.3;

/** Heights of the ground at least every half metre along the walls. */
export function groundAlong(footprint: readonly Point[], { heightAt }: Pick<Terrain, "heightAt">): number[] {
  return footprint.flatMap((a, i) => {
    const b = footprint[(i + 1) % footprint.length]!;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5);
    return Array.from({ length: steps }, (_, step) => {
      const t = step / steps;
      return heightAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t);
    });
  });
}

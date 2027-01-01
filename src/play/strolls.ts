import type { Point, World } from "../contracts/world";
import { widthOf } from "./lane";
import { createRoutes } from "./routes";
import { keepRight } from "./side";

/** The middle of the calçada, which is 60 cm wide and lies inside the edge of the road. */
const INSIDE_METRES = 0.3;

/**
 * A part of the calçada for each person, on the right side when going from the first place to the
 * second. Each place must be nearer to its own street than to a side street. Nobody else walks
 * there, no car comes there and no wall is in the way: tests/play/people-village.test.ts checks it.
 */
export const STROLLS: readonly (readonly [Point, Point])[] = [
  // Rua Paulino da Cunha e Silva
  [{ x: -3, z: -27 }, { x: 11, z: 6 }],
  [{ x: -12, z: -45 }, { x: -38, z: -109 }],
  [{ x: -26, z: -73 }, { x: -11, z: -41 }],
  [{ x: 75, z: 100 }, { x: 24, z: 32 }],
  [{ x: 38, z: 68 }, { x: 63, z: 87.5 }],
  // Avenida Félix da Silva Figueiredo
  [{ x: -208, z: -84 }, { x: -183, z: 0 }],
  // Rua Major Areosa Feio
  [{ x: -204, z: -188 }, { x: -140, z: -220 }],
  // Rua Maria Rosário Figueiredo
  [{ x: -210, z: -192 }, { x: -222, z: -223 }],
];

/** The line along the calçada between two places. Undefined if no roads join them. */
export function findStroll(
  { roads }: Pick<World, "roads">,
  [from, to]: readonly [Point, Point],
): Point[] | undefined {
  const route = createRoutes(roads).between(from, to);
  if (!route || route.length < 2) return undefined;
  const distances = route
    .slice(1)
    .map((end, i) => Math.max(0, widthOf(route[i]!, end, roads) / 2 - INSIDE_METRES));
  return keepRight(route, distances);
}

import type { Point } from "../src/contracts/world";

/** A corner closer than this to the straight line between its neighbours is not a real corner. */
const MIN_CORNER_METRES = 0.05;
const MIN_AREA_SQUARE_METRES = 4;

/**
 * Removes the corners that add nothing to the outline of a building. Returns undefined if what is
 * left is not a usable building. Order and direction stay the same, and the input is not changed.
 */
export function cleanOutline(corners: readonly Point[]): Point[] | undefined {
  if (!corners.every(({ x, z }) => Number.isFinite(x) && Number.isFinite(z))) return undefined;

  const outline = [...corners];
  while (outline.length >= 3) {
    // One at a time, flattest first. Removing all of them at once could erase a round wall, where
    // every corner is almost in line with its neighbours.
    const { index, distance } = flattestCorner(outline);
    if (distance >= MIN_CORNER_METRES) break;
    outline.splice(index, 1);
  }

  if (outline.length < 3 || area(outline) < MIN_AREA_SQUARE_METRES) return undefined;
  return outline;
}

/** On a tie the last one wins, so that a closed outline loses its end and not its start. */
function flattestCorner(outline: readonly Point[]): { index: number; distance: number } {
  let index = 0;
  let distance = Infinity;
  outline.forEach((corner, i) => {
    const before = outline.at(i - 1)!;
    const after = outline[(i + 1) % outline.length]!;
    const d = distanceToLine(corner, before, after);
    if (d <= distance) {
      index = i;
      distance = d;
    }
  });
  return { index, distance };
}

/** Zero for a repeated corner, because the line passes through the neighbour in the same place. */
function distanceToLine(point: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const length = Math.hypot(dx, dz);
  // The outline goes to this corner and straight back: a spike with no width.
  if (length === 0) return 0;
  return Math.abs(dx * (point.z - a.z) - dz * (point.x - a.x)) / length;
}

function area(outline: readonly Point[]): number {
  const origin = outline[0]!;
  let twice = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    twice += (a.x - origin.x) * (b.z - origin.z) - (b.x - origin.x) * (a.z - origin.z);
  });
  return Math.abs(twice) / 2;
}

import type { Point } from "../contracts/world";

export interface MinimapPosition {
  /** Pixels from the left side of the map. */
  readonly x: number;
  /** Pixels from the top of the map. */
  readonly y: number;
  /** False when the place is too far away: x and y are then on the edge, in its direction. */
  readonly onMap: boolean;
}

/**
 * Where to draw a place on a square map with the player in the middle and north always up.
 * `widthPixels` and `widthMetres` are the size of the map and how much of the village it shows
 * from side to side. Both must be above zero.
 */
export function minimapPosition(
  place: Point,
  player: Point,
  widthPixels: number,
  widthMetres: number,
): MinimapPosition {
  const east = place.x - player.x;
  const south = place.z - player.z;
  // The map is square, so the longer of the two sides decides whether the place fits.
  const reach = Math.max(Math.abs(east), Math.abs(south));
  const onMap = reach <= widthMetres / 2;

  // Shrinking both sides by the same amount keeps a far place on the line towards it.
  const metresToEdge = onMap ? widthMetres / 2 : reach;
  const middle = widthPixels / 2;
  return {
    x: middle + (east / metresToEdge) * middle,
    y: middle + (south / metresToEdge) * middle,
    onMap,
  };
}

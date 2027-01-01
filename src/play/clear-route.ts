import type { Bounds, Collider, Point } from "../contracts/world";
import { type Placed, pushOut } from "./car-body";
import { createFollower } from "./follow";

/** The car is 3.8 m long, so nothing fits between two places that are this near. */
const STEP_METRES = 0.25;

/**
 * The places where the car touches a wall, a tree or the edge of the village when it follows this
 * route. Places that follow each other count as one: the first of them. Empty if the route is clear.
 *
 * `nearby` comes from createNearby in car-body.ts. Make it once for all the routes.
 */
export function touchedPlaces(
  route: readonly Point[],
  nearby: (place: Point) => readonly Collider[],
  bounds: Bounds,
): Placed[] {
  if (route.length === 0) return [];
  const follower = createFollower(route);
  const steps = Math.ceil(follower.metres / STEP_METRES);
  const places: Placed[] = [];
  let touchedBefore = false;
  for (let i = 0; i <= steps; i++) {
    const place = follower.at(i === steps ? follower.metres : i * STEP_METRES);
    const touched = touches(place, nearby(place), bounds);
    if (touched && !touchedBefore) places.push(place);
    touchedBefore = touched;
  }
  return places;
}

function touches(car: Placed, colliders: readonly Collider[], bounds: Bounds): boolean {
  // pushOut only knows the walls themselves, so it does not see a car in the middle of a large house.
  if (colliders.some(({ footprint }) => isInside(car, footprint))) return true;
  return pushOut(car, colliders, bounds)?.touched ?? true;
}

/** Counts the walls to the east: an odd number means inside. */
function isInside({ x, z }: Point, outline: readonly Point[]): boolean {
  let inside = false;
  let a = outline.at(-1)!;
  for (const b of outline) {
    if (a.z > z !== b.z > z && x < a.x + ((z - a.z) / (b.z - a.z)) * (b.x - a.x)) inside = !inside;
    a = b;
  }
  return inside;
}

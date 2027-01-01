import type { Collider, Point, World } from "../contracts/world";
import { isFree } from "./collide";
import type { Look } from "./look";

export const FULL_DISTANCE = 5;
export const EYE_HEIGHT = 1.5;
/** Room kept around the camera. It must be less than the radius of a person. */
export const CLEARANCE = 0.25;

/** How far behind, and how high above the ground it looks. */
export interface CameraShape {
  readonly distance: number;
  readonly eyes: number;
}
export const BEHIND_PERSON: CameraShape = { distance: FULL_DISTANCE, eyes: EYE_HEIGHT };
export const BEHIND_CAR: CameraShape = { distance: 7.5, eyes: 1.8 };

const SEARCH_STEP = 0.1;
const RETURN_SPEED = 3; // higher is faster
const HIDE_PERSON_WITHIN = 0.8;

export interface CameraView extends Point {
  readonly y: number;
  /** The camera looks at the person, at this height. */
  readonly targetY: number;
  /** False when the camera is so close that the person would fill the screen. */
  readonly showPerson: boolean;
}

export interface FollowCamera {
  update(seconds: number, person: Point & { y: number }, look: Look): CameraView;
}

/** `world.colliders` may become another list later, for example when a car has moved. */
export function createFollowCamera(
  world: Pick<World, "colliders" | "heightAt">,
  shape = BEHIND_PERSON,
): FollowCamera {
  let known = world.colliders;
  let buildings = withBoxes(known, shape.distance + CLEARANCE);
  let distance = shape.distance;

  return {
    update(seconds, person, look) {
      if (known !== world.colliders) {
        known = world.colliders;
        buildings = withBoxes(known, shape.distance + CLEARANCE);
      }
      const eyes = person.y + shape.eyes;
      const flat = Math.cos(look.pitch);
      const at = (d: number): Point & { y: number } => ({
        x: person.x - Math.sin(look.heading) * flat * d,
        y: eyes + Math.sin(look.pitch) * d,
        z: person.z + Math.cos(look.heading) * flat * d,
      });

      const near = buildings
        .filter((b) => person.x > b.minX && person.x < b.maxX && person.z > b.minZ && person.z < b.maxZ)
        .map((b) => b.collider);
      const allowed = freeDistance(shape.distance, (d) => {
        const p = at(d);
        return (
          p.y - CLEARANCE >= world.heightAt(p.x, p.z) &&
          isFree(p, p.y - CLEARANCE, { radius: CLEARANCE, height: 2 * CLEARANCE }, near)
        );
      });

      // Come closer at once, so that the inside of a wall is never seen. Move back gently.
      distance =
        allowed < distance
          ? allowed
          : allowed + (distance - allowed) * Math.exp(-RETURN_SPEED * seconds);
      return { ...at(distance), targetY: eyes, showPerson: distance > HIDE_PERSON_WITHIN };
    },
  };
}

/** With the box from which the camera can reach each one. */
function withBoxes(colliders: readonly Collider[], reach: number) {
  return colliders.map((collider) => ({
    collider,
    minX: Math.min(...collider.footprint.map((p) => p.x)) - reach,
    maxX: Math.max(...collider.footprint.map((p) => p.x)) + reach,
    minZ: Math.min(...collider.footprint.map((p) => p.z)) - reach,
    maxZ: Math.max(...collider.footprint.map((p) => p.z)) + reach,
  }));
}

/** How far back the camera can go before something is in the way. */
function freeDistance(full: number, free: (distance: number) => boolean): number {
  const steps = Math.round(full / SEARCH_STEP);
  for (let i = 1; i <= steps; i++) {
    if (free(i * SEARCH_STEP)) continue;
    // Narrow it down, so that the camera glides along a wall instead of jumping in steps.
    let clear = (i - 1) * SEARCH_STEP;
    let blocked = i * SEARCH_STEP;
    for (let j = 0; j < 8; j++) {
      const middle = (clear + blocked) / 2;
      if (free(middle)) clear = middle;
      else blocked = middle;
    }
    return clear;
  }
  return full;
}

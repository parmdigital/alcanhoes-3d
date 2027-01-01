import type { Point, World } from "../contracts/world";
import { isFree } from "./collide";
import type { Look } from "./look";

export const FULL_DISTANCE = 5;
export const EYE_HEIGHT = 1.5;
/** Room kept around the camera. It must be less than the radius of a person. */
export const CLEARANCE = 0.25;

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

export function createFollowCamera(world: World): FollowCamera {
  const reach = FULL_DISTANCE + CLEARANCE;
  const buildings = world.colliders.map((collider) => ({
    collider,
    minX: Math.min(...collider.footprint.map((p) => p.x)) - reach,
    maxX: Math.max(...collider.footprint.map((p) => p.x)) + reach,
    minZ: Math.min(...collider.footprint.map((p) => p.z)) - reach,
    maxZ: Math.max(...collider.footprint.map((p) => p.z)) + reach,
  }));
  let distance = FULL_DISTANCE;

  return {
    update(seconds, person, look) {
      const eyes = person.y + EYE_HEIGHT;
      const flat = Math.cos(look.pitch);
      const at = (d: number): Point & { y: number } => ({
        x: person.x - Math.sin(look.heading) * flat * d,
        y: eyes + Math.sin(look.pitch) * d,
        z: person.z + Math.cos(look.heading) * flat * d,
      });

      const near = buildings
        .filter((b) => person.x > b.minX && person.x < b.maxX && person.z > b.minZ && person.z < b.maxZ)
        .map((b) => b.collider);
      const allowed = freeDistance((d) => {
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

/** How far back the camera can go before something is in the way. */
function freeDistance(free: (distance: number) => boolean): number {
  const steps = Math.round(FULL_DISTANCE / SEARCH_STEP);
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
  return FULL_DISTANCE;
}

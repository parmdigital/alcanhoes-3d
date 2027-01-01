import type { Point, World } from "../contracts/world";
import { CAR, type Placed, carCollider, fromCar, metresFromCar } from "./car-body";
import { isFree } from "./collide";
import { PERSON } from "./walk";

const REACH = 1.2; // metres from the side of the car
/** The car must be almost still before the person can get out. */
const SLOW = 0.5;
const GAP = 0.05;

export function canEnter(car: Placed, person: Point): boolean {
  return metresFromCar(car, person) <= REACH;
}

/**
 * Where the person stands after getting out: next to the driver's door, on the left, or else the
 * nearest free side. Undefined if the car still moves or there is no room.
 */
export function placeToLeave(
  world: World,
  car: Placed & { readonly y: number; readonly speed: number },
): Point | undefined {
  if (Math.abs(car.speed) > SLOW) return undefined;
  const beside = CAR.width / 2 + PERSON.radius + GAP;
  const behind = CAR.length / 2 + PERSON.radius + GAP;
  const places = [
    [0.3, -beside],
    [0.3, beside],
    [-1.2, -beside],
    [-1.2, beside],
    [1.5, -beside],
    [1.5, beside],
    [-behind, 0],
    [behind, 0],
  ] as const;
  const solid = [...world.colliders, carCollider(car)];
  const { minX, maxX, minZ, maxZ } = world.bounds;
  return places
    .map(([front, right]) => fromCar(car, front, right))
    .find(
      (p) =>
        p.x >= minX + PERSON.radius &&
        p.x <= maxX - PERSON.radius &&
        p.z >= minZ + PERSON.radius &&
        p.z <= maxZ - PERSON.radius &&
        isFree(p, world.heightAt(p.x, p.z), PERSON, solid),
    );
}

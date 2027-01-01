import type { Collider, World } from "../contracts/world";
import { CAR, createNearby, fromCar, type Placed, pushOut } from "./car-body";
import type { WalkIntent } from "./walk";

/** How the car feels. Metres, seconds and radians. */
export const DRIVING = {
  topSpeed: 14, // 50 km/h
  topSpeedOnGrass: 6,
  topSpeedBack: 4,
  power: 4,
  brakes: 8,
  /** Slows the car down when nobody presses anything. */
  drag: 2.5,
  /** Slows it down when it is faster than the surface allows. */
  slowDown: 6,
  /** The front wheels, when slow. This turns in a circle of about 8 m from wall to wall. */
  maxSteer: 0.62,
  /** The wheels need this long to turn all the way. */
  steerSeconds: 0.3,
  /** In fast bends the wheels turn less, so that the car is never pushed aside harder than this. */
  sidePush: 6,
};

const GRAVITY = 9.8;
// Off the roads the ground can be steeper. The car must always be able to get out again.
const STEEPEST = 0.25;
const TILT_SPEED = 10; // higher follows the ground faster
const STEP = 1 / 60;
// As in walk.ts: do not jump after a pause, such as a hidden tab.
const MAX_FRAME = 0.25;

export interface DriveIntent {
  /** -1 to 1. Backwards brakes first. */
  readonly forward: number;
  /** -1 to 1. Positive turns right. */
  readonly right: number;
  readonly brake: boolean;
}

export const PARKED: DriveIntent = { forward: 0, right: 0, brake: true };

export interface CarState extends Placed {
  /** The ground below the middle. */
  readonly y: number;
  /** Metres per second, negative when it goes back. */
  readonly speed: number;
  /** The front wheels, in radians. Positive points right. */
  readonly steer: number;
  /** Radians. Positive lifts the front. */
  readonly pitch: number;
  /** Radians. Positive lifts the right side. */
  readonly roll: number;
  /** Metres forward since the start, minus those back. It turns the wheels. */
  readonly driven: number;
}

export interface Car {
  /** Moves for `seconds` and returns where to draw the car. */
  update(seconds: number, intent: DriveIntent): CarState;
  /** Parks it somewhere else at once. */
  placeAt(place: Placed): void;
}

/** The keys and the stick that make the person walk also drive the car. */
export function driveIntent({ forward, right }: WalkIntent, brake: boolean): DriveIntent {
  // A thumb never pushes exactly up. Squared, a small mistake hardly turns the wheels.
  return { forward, right: right * Math.abs(right), brake };
}

/** `moving` gives what is solid and not always in the same place, such as the other cars. */
export function createCar(
  world: World,
  start: Placed,
  moving: () => readonly Collider[] = () => [],
): Car {
  const nearby = createNearby(world.colliders);
  const parkedAt = ({ x, z, heading }: Placed): CarState => {
    const place = { x, z, heading };
    return { ...place, speed: 0, steer: 0, driven: 0, ...onGround(world, place) };
  };
  let current = parkedAt(start);
  let previous = current;
  let waiting = 0;

  return {
    update(seconds, intent) {
      // Always move in equal steps, so that slow and fast devices drive the same way.
      waiting += Math.min(seconds, MAX_FRAME);
      while (waiting >= STEP) {
        previous = current;
        current = step(current, intent);
        waiting -= STEP;
      }
      return between(previous, current, waiting / STEP);
    },
    placeAt(place) {
      previous = current = parkedAt(place);
    },
  };

  function step(car: CarState, intent: DriveIntent): CarState {
    const speed = nextSpeed(world, car, intent);
    const steer = nextSteer(car.steer, intent.right, speed);

    // The back wheels only roll. The front ones pull the car round.
    const turn = (speed * Math.tan(steer) * STEP) / CAR.wheelbase;
    const back = fromCar(car, -CAR.wheelbase / 2, 0);
    const rolled = fromCar({ ...back, heading: car.heading + turn / 2 }, speed * STEP, 0);
    const turned = { ...rolled, heading: car.heading + turn };
    const wanted = { ...fromCar(turned, CAR.wheelbase / 2, 0), heading: turned.heading };

    // A car that stands still must not creep away by rounding.
    const result =
      speed === 0 ? { place: car, touched: false } : pushOut(wanted, [...nearby(car), ...moving()], world.bounds);
    const place = result?.place ?? car;
    // Against a wall, only the speed along it is left.
    const metres = forwardMetres(car, place);
    const left = result && !result.touched ? speed : slower(speed, metres / STEP);

    const ground = onGround(world, place);
    const ease = 1 - Math.exp(-TILT_SPEED * STEP);
    return {
      x: place.x,
      y: ground.y,
      z: place.z,
      heading: place.heading,
      speed: left,
      steer,
      pitch: car.pitch + (ground.pitch - car.pitch) * ease,
      roll: car.roll + (ground.roll - car.roll) * ease,
      driven: car.driven + metres,
    };
  }

  function between(a: CarState, b: CarState, t: number): CarState {
    const mix = (from: number, to: number): number => from + (to - from) * t;
    const x = mix(a.x, b.x);
    const z = mix(a.z, b.z);
    return {
      x,
      y: world.heightAt(x, z),
      z,
      heading: mix(a.heading, b.heading),
      speed: b.speed,
      steer: mix(a.steer, b.steer),
      pitch: mix(a.pitch, b.pitch),
      roll: mix(a.roll, b.roll),
      driven: mix(a.driven, b.driven),
    };
  }
}

function nextSpeed(world: World, car: CarState, { forward, brake }: DriveIntent): number {
  const { speed } = car;
  const direction = speed === 0 ? Math.sign(forward) : Math.sign(speed);
  const pushed = forward !== 0 && Math.sign(forward) === direction;
  if (brake || (forward !== 0 && !pushed)) return towardsZero(speed, DRIVING.brakes * STEP);
  // The drag is stronger than any slope that counts, so a car that stands still stays there.
  if (!pushed) return towardsZero(speed, DRIVING.drag * STEP);

  const grass = world.surfaceAt(car.x, car.z) === "grass";
  const surface = grass ? DRIVING.topSpeedOnGrass : DRIVING.topSpeed;
  const top = Math.abs(forward) * (direction > 0 ? surface : Math.min(surface, DRIVING.topSpeedBack));
  const size = Math.abs(speed);
  if (size > top) return direction * Math.max(top, size - DRIVING.slowDown * STEP);

  const slope = Math.min(STEEPEST, Math.tan(car.pitch) * direction);
  return direction * Math.min(top, size + (DRIVING.power - GRAVITY * slope) * STEP);
}

function nextSteer(steer: number, right: number, speed: number): number {
  const { maxSteer, sidePush, steerSeconds } = DRIVING;
  const limit = Math.min(maxSteer, Math.atan((sidePush * CAR.wheelbase) / Math.max(speed ** 2, 0.01)));
  const change = Math.max(-1, Math.min(1, right)) * limit - steer;
  const most = (maxSteer / steerSeconds) * STEP;
  return steer + Math.max(-most, Math.min(most, change));
}

/** The height of the ground, and how it slopes below the four wheels. */
export function onGround(
  world: Pick<World, "heightAt">,
  car: Placed,
): Pick<CarState, "y" | "pitch" | "roll"> {
  const at = (front: number, right: number): number => {
    const p = fromCar(car, (front * CAR.wheelbase) / 2, (right * CAR.track) / 2);
    return world.heightAt(p.x, p.z);
  };
  const [frontLeft, frontRight, backLeft, backRight] = [at(1, -1), at(1, 1), at(-1, -1), at(-1, 1)];
  return {
    y: world.heightAt(car.x, car.z),
    pitch: Math.atan((frontLeft + frontRight - backLeft - backRight) / 2 / CAR.wheelbase),
    roll: Math.atan((frontRight + backRight - frontLeft - backLeft) / 2 / CAR.track),
  };
}

function forwardMetres(from: Placed, to: Placed): number {
  return (to.x - from.x) * Math.sin(from.heading) - (to.z - from.z) * Math.cos(from.heading);
}

/** Never faster than it was, and never the other way. */
function slower(speed: number, real: number): number {
  return Math.sign(speed) * Math.max(0, Math.min(Math.abs(speed), real * Math.sign(speed)));
}

function towardsZero(speed: number, change: number): number {
  return Math.sign(speed) * Math.max(0, Math.abs(speed) - change);
}

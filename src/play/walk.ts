import type { Collider, Point, World } from "../contracts/world";
import { type Body, moveAround } from "./collide";

export const WALK_SPEED = 1.5;
export const RUN_SPEED = 4.5;
export const PERSON: Body = { radius: 0.35, height: 1.8 };

const TURN_SPEED = 12; // radians per second
const STEP = 1 / 60;
// After a pause, such as a hidden tab, do not try to catch up on all the lost time.
const MAX_FRAME = 0.25;

/** What the player wants to do. The keyboard makes it now, touch controls later. */
export interface WalkIntent {
  /** -1 to 1, relative to where the camera looks. */
  readonly forward: number;
  readonly right: number;
  readonly run: boolean;
}

export interface WalkState extends Point {
  readonly y: number;
  /** Radians clockwise from north, as in the contract. */
  readonly heading: number;
  /** Metres walked so far. It moves the legs. */
  readonly walked: number;
}

export interface Walker {
  /** Moves for `seconds` and returns where to draw the person. */
  update(seconds: number, intent: WalkIntent, viewHeading: number): WalkState;
  /** Puts the person somewhere else at once, such as next to a car. */
  placeAt(place: Point & { heading: number }): void;
}

/** `moving` gives what is solid and not always in the same place, such as the other cars. */
export function createWalker(
  world: World,
  start: Point & { heading: number },
  moving: () => readonly Collider[] = () => [],
): Walker {
  let current: WalkState = {
    x: start.x,
    y: world.heightAt(start.x, start.z),
    z: start.z,
    heading: start.heading,
    walked: 0,
  };
  let previous = current;
  let waiting = 0;

  return {
    update(seconds, intent, viewHeading) {
      // Always move in equal steps, so that slow and fast devices walk the same way.
      waiting += Math.min(seconds, MAX_FRAME);
      while (waiting >= STEP) {
        previous = current;
        current = step(world, moving(), current, intent, viewHeading);
        waiting -= STEP;
      }
      return between(world, previous, current, waiting / STEP);
    },
    placeAt({ x, z, heading }) {
      previous = current = { x, y: world.heightAt(x, z), z, heading, walked: current.walked };
    },
  };
}

function step(
  world: World,
  moving: readonly Collider[],
  state: WalkState,
  intent: WalkIntent,
  viewHeading: number,
): WalkState {
  const size = Math.hypot(intent.forward, intent.right);
  if (size === 0) return state;

  const direction = viewHeading + Math.atan2(intent.right, intent.forward);
  // Diagonals are not faster, and half a push on a touch stick is half the speed.
  const distance = (intent.run ? RUN_SPEED : WALK_SPEED) * Math.min(size, 1) * STEP;
  const { minX, maxX, minZ, maxZ } = world.bounds;
  const target = {
    x: clamp(state.x + Math.sin(direction) * distance, minX + PERSON.radius, maxX - PERSON.radius),
    z: clamp(state.z - Math.cos(direction) * distance, minZ + PERSON.radius, maxZ - PERSON.radius),
  };
  const { x, z } = moveAround(state, target, state.y, PERSON, [...world.colliders, ...moving]);

  const turn = shortestTurn(state.heading, direction);
  return {
    x,
    y: world.heightAt(x, z),
    z,
    heading: state.heading + clamp(turn, -TURN_SPEED * STEP, TURN_SPEED * STEP),
    walked: state.walked + Math.hypot(x - state.x, z - state.z),
  };
}

function between(world: World, a: WalkState, b: WalkState, t: number): WalkState {
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  return {
    x,
    y: world.heightAt(x, z),
    z,
    heading: a.heading + (b.heading - a.heading) * t,
    walked: a.walked + (b.walked - a.walked) * t,
  };
}

function shortestTurn(from: number, to: number): number {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

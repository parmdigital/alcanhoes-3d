import type { Collider, Point, World } from "../contracts/world";
import { type Placed, metresFromCar } from "./car-body";
import { createFollower, type Follower } from "./follow";
import { PERSON, type WalkState } from "./walk";

// As in walk.ts: do not jump after a pause, such as a hidden tab.
const MAX_FRAME = 0.25;
/** Metres per second. Each person has their own pace, and all are slower than the player. */
const SLOWEST = 0.85;
const FASTEST = 1.3;
const TURN_SPEED = 3; // radians per second
/** They only walk when they look about where they go. */
const FACING = 0.4;
/** At each end they stand still for a moment. */
const PAUSE = 3;
/** With somebody in the way, they turn back after this long. */
const PATIENCE = 4;
const LOOK_AHEAD = 1;
const LOOK_STEP = 0.2;
/** Kept free between a person and the player or the car. */
const GAP = 0.1;
/** Corners of the solid shape of a person. */
const CORNERS = 8;

export interface PeopleFrame {
  readonly seconds: number;
  /** The player on foot. Missing while driving. */
  readonly person?: Point;
  readonly car: Placed;
}

export interface People {
  /** Moves the people and returns where to draw them, always in the same order. */
  update(frame: PeopleFrame): readonly WalkState[];
  readonly places: readonly WalkState[];
  /** The people as something solid, for the player and the car of the player. */
  readonly colliders: readonly Collider[];
}

interface Stroller {
  readonly path: Follower;
  readonly pace: number;
  along: number;
  way: 1 | -1;
  /** Seconds left to stand still. */
  pause: number;
  /** Seconds with somebody in the way. */
  blocked: number;
  state: WalkState;
}

/** People who walk up and down, each on their own line. They never meet, so they do not look for each other. */
export function createPeople(
  world: Pick<World, "heightAt">,
  lines: readonly (readonly Point[])[],
): People {
  const strollers = lines.map((line, i): Stroller => {
    const path = createFollower(line);
    // Spread out, and not all in step.
    const along = path.metres * ((i * 0.37) % 1);
    const { x, z, heading } = path.at(along);
    const state = { x, y: world.heightAt(x, z), z, heading, walked: 0 };
    const pace = SLOWEST + (FASTEST - SLOWEST) * ((i * 0.62) % 1);
    return { path, pace, along, way: 1, pause: 0, blocked: 0, state };
  });
  let places = strollers.map(({ state }) => state);
  let colliders = places.map(solid);

  return {
    get places() {
      return places;
    },
    get colliders() {
      return colliders;
    },
    update(frame) {
      const seconds = Math.min(frame.seconds, MAX_FRAME);
      for (const stroller of strollers) walk(stroller, seconds, frame);
      places = strollers.map(({ state }) => state);
      colliders = places.map(solid);
      return places;
    },
  };

  function walk(stroller: Stroller, seconds: number, frame: PeopleFrame): void {
    const { path, state } = stroller;
    const turn = shortTurn(headingAt(stroller, stroller.along) - state.heading);
    const turned = Math.max(-TURN_SPEED * seconds, Math.min(TURN_SPEED * seconds, turn));
    const heading = state.heading + turned;

    let metres = 0;
    if (stroller.pause > 0) {
      stroller.pause -= seconds;
      if (stroller.pause <= 0) stroller.way = stroller.way === 1 ? -1 : 1;
    } else if (isInTheWay(stroller, stroller.way, frame)) {
      stroller.blocked += seconds;
      const back = stroller.way === 1 ? -1 : 1;
      if (stroller.blocked > PATIENCE && !isInTheWay(stroller, back, frame)) {
        stroller.way = back;
        stroller.blocked = 0;
      }
    } else if (Math.abs(turn) < FACING) {
      stroller.blocked = 0;
      const left = stroller.way === 1 ? path.metres - stroller.along : stroller.along;
      metres = Math.min(left, stroller.pace * seconds);
      if (metres === left) stroller.pause = PAUSE;
    }

    stroller.along += stroller.way * metres;
    const { x, z } = path.at(stroller.along);
    stroller.state = { x, y: world.heightAt(x, z), z, heading, walked: state.walked + metres };
  }
}

function headingAt({ path, way }: Stroller, along: number): number {
  return path.at(along).heading + (way === 1 ? 0 : Math.PI);
}

/** True if the next metre leads closer to the player or the car than there is room for. */
function isInTheWay({ path, along, state }: Stroller, way: 1 | -1, { person, car }: PeopleFrame): boolean {
  const room = (p: Point): number =>
    Math.min(
      person ? Math.hypot(p.x - person.x, p.z - person.z) - 2 * PERSON.radius : Infinity,
      metresFromCar(car, p) - PERSON.radius,
    );
  const now = room(state);
  if (now > LOOK_AHEAD + GAP) return false;
  for (let metres = LOOK_STEP; metres <= LOOK_AHEAD + 1e-9; metres += LOOK_STEP) {
    const there = room(path.at(along + way * metres));
    // Somebody who already stands too close may still walk away.
    if (there < GAP && there < now) return true;
  }
  return false;
}

/** Something upright and almost round. */
function solid({ x, y, z }: WalkState): Collider {
  return {
    id: "person",
    footprint: Array.from({ length: CORNERS }, (_, i) => {
      const angle = (i * 2 * Math.PI) / CORNERS;
      return { x: x + Math.sin(angle) * PERSON.radius, z: z - Math.cos(angle) * PERSON.radius };
    }),
    bottom: y - 1,
    top: y + PERSON.height,
  };
}

/** The same turn the short way round: from -PI to PI. */
function shortTurn(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

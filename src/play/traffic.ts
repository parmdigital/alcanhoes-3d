import type { Collider, Point, World } from "../contracts/world";
import { type CarState, onGround } from "./car";
import { CAR, type Placed, carCollider, carsTouch, metresFromCar } from "./car-body";
import type { Loop } from "./loop";
import { nextSpeed } from "./pace";
import { PERSON } from "./walk";

const CARS_ON_EACH = 2;
// As in walk.ts: do not jump after a pause, such as a hidden tab.
const MAX_FRAME = 0.25;
/** A car at full speed needs 14 m to stop gently, and stays 2 m away. */
const LOOK_AHEAD = 20;
const LOOK_STEP = 0.25;
const BEND_STEP = 1;
/** Kept free beside the player and the car of the player. */
const BESIDE = 0.1;
const TILT_SPEED = 10; // as in car.ts

/** A car that has waited this long goes on somewhere else, if the player is far from both places. */
const PATIENCE = 20;
const UNSEEN = 120;
const FREE_AROUND = 25;

export interface TrafficFrame {
  readonly seconds: number;
  /** The player on foot. Missing while driving. */
  readonly person?: Point;
  /** The car of the player, which may stand in the way. */
  readonly car: Placed;
  /** True in the view from above, where the player sees every car. */
  readonly seesAll: boolean;
}

export interface Traffic {
  /** Moves the cars and returns where to draw them, always in the same order. */
  update(frame: TrafficFrame): readonly CarState[];
  /** The cars as something solid, for the player and the car of the player. */
  readonly colliders: readonly Collider[];
}

interface Driver {
  readonly loop: Loop;
  along: number;
  waited: number;
  state: CarState;
}

/**
 * Cars that drive round and round, and stop for the player and for each other. Cars on different
 * loops do not look at each other, so the loops must not meet.
 */
export function createTraffic(world: Pick<World, "heightAt">, loops: readonly Loop[]): Traffic {
  const drivers = loops.flatMap((loop) =>
    Array.from({ length: CARS_ON_EACH }, (_, i): Driver => {
      const along = (i * loop.metres) / CARS_ON_EACH;
      return { loop, along, waited: 0, state: standing(loop, along) };
    }),
  );
  const solid = (): Collider[] => drivers.map(({ state }) => carCollider(state));
  let colliders = solid();

  return {
    get colliders() {
      return colliders;
    },
    update(frame) {
      const seconds = Math.min(frame.seconds, MAX_FRAME);
      for (const driver of drivers) {
        drive(driver, seconds, frame);
        driver.waited = driver.state.speed < 0.1 ? driver.waited + seconds : 0;
        if (driver.waited > PATIENCE) goElsewhere(driver, frame);
      }
      colliders = solid();
      return drivers.map(({ state }) => state);
    },
  };

  function standing(loop: Loop, along: number): CarState {
    const { x, z, heading, steer } = loop.at(along);
    return { x, z, heading, steer, speed: 0, driven: 0, ...onGround(world, { x, z, heading }) };
  }

  function drive(driver: Driver, seconds: number, frame: TrafficFrame): void {
    const { loop, state } = driver;
    const speed = nextSpeed(state.speed, seconds, {
      bends: bendsAhead(driver),
      end: Infinity,
      free: Math.min(toCarAhead(driver), toPlayer(driver, frame)),
    });
    const metres = speed * seconds;
    driver.along = (driver.along + metres) % loop.metres;

    const { x, z, heading, steer } = loop.at(driver.along);
    const ground = onGround(world, { x, z, heading });
    const ease = 1 - Math.exp(-TILT_SPEED * seconds);
    driver.state = {
      x,
      y: ground.y,
      z,
      heading,
      speed,
      steer,
      pitch: state.pitch + (ground.pitch - state.pitch) * ease,
      roll: state.roll + (ground.roll - state.roll) * ease,
      driven: state.driven + metres,
    };
  }

  /** Free metres to the next car on the same loop. */
  function toCarAhead(driver: Driver): number {
    const metres = drivers
      .filter((other) => other !== driver && other.loop === driver.loop)
      .map((other) => ahead(driver.along, other.along, driver.loop.metres) - CAR.length);
    return Math.min(Infinity, ...metres);
  }

  /** The car that waits too long is stuck behind something. Nobody sees it leave or arrive. */
  function goElsewhere(driver: Driver, { person, car, seesAll }: TrafficFrame): void {
    const player = person ?? car;
    const isFar = (p: Point): boolean => distance(p, player) > UNSEEN;
    if (seesAll || !isFar(driver.state)) return;
    const { loop } = driver;
    for (let metres = FREE_AROUND; metres < loop.metres; metres += FREE_AROUND) {
      const along = (driver.along + metres) % loop.metres;
      const place = loop.at(along);
      const others = drivers.filter((other) => other !== driver).map(({ state }) => state);
      if (!isFar(place)) continue;
      if ([car, ...others].some((other) => distance(other, place) < FREE_AROUND)) continue;
      driver.along = along;
      driver.waited = 0;
      driver.state = standing(loop, along);
      return;
    }
  }
}

/** Metres forward along a loop from one place to another, less than a lap. */
function ahead(from: number, to: number, lap: number): number {
  return (((to - from) % lap) + lap) % lap;
}

function bendsAhead({ loop, along }: Driver) {
  const bends = [];
  for (let metres = 0; metres <= LOOK_AHEAD; metres += BEND_STEP) {
    bends.push({ metres, turn: loop.at(along + metres).turn });
  }
  return bends;
}

/** Free metres to the first place where the car would touch the player or the car of the player. */
function toPlayer({ loop, along, state }: Driver, { person, car }: TrafficFrame): number {
  const reach = LOOK_AHEAD + CAR.length;
  const isPersonNear = person !== undefined && distance(person, state) < reach;
  const isCarNear = distance(car, state) < reach;
  if (!isPersonNear && !isCarNear) return Infinity;
  for (let metres = LOOK_STEP; metres <= LOOK_AHEAD; metres += LOOK_STEP) {
    const place = loop.at(along + metres);
    if (isPersonNear && metresFromCar(place, person) < PERSON.radius + BESIDE) return metres - LOOK_STEP;
    if (isCarNear && carsTouch(place, car, BESIDE)) return metres - LOOK_STEP;
  }
  return Infinity;
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

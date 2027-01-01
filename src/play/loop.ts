import type { Point, World } from "../contracts/world";
import { CAR, fromCar, type Placed } from "./car-body";
import { keepInLane } from "./lane";
import { createRoutes } from "./routes";

/**
 * Two ways round the village for the cars, through the middle of these streets, in this order.
 * Of all the ways round, these two fit: the car touches no wall, its corners are not too sharp, it
 * stays away from where the player starts, and the two never meet. The other direction does not fit.
 * tests/play/traffic-village.test.ts checks this.
 */
export const LOOPS: readonly (readonly Point[])[] = [
  [
    { x: -138.6, z: -4.6 }, // Rua Cidade de Santarém
    { x: -5.5, z: 6.8 }, // Rua de Santa Marta
    { x: 16.7, z: 22.2 }, // Rua Paulino da Cunha e Silva
    { x: 12.7, z: 92.8 }, // a street without a name on the map
    { x: -73.6, z: 131.7 }, // Rua Doutor António Monteiro
    { x: -113.5, z: 127 }, // Avenida Félix da Silva Figueiredo
  ],
  [
    { x: -129.5, z: -208.6 }, // Rua Paulino da Cunha e Silva
    { x: -150.7, z: -216.4 }, // Rua Major Areosa Feio
    { x: -203.6, z: -223.6 }, // Praça Glaúco Oliveira
    { x: -220, z: -231.5 }, // Rua Dom Pedro I
    { x: -214.5, z: -201.9 }, // Rua Maria Rosário Figueiredo
    { x: -158.9, z: -148.8 }, // Rua António Bastos
  ],
];

/** A way round that ends where it starts. Places are metres along it, and go on after a lap. */
export interface Loop {
  readonly metres: number;
  at(along: number): OnLoop;
}

export interface OnLoop extends Placed {
  /** The front wheels, in radians. Positive points right. */
  readonly steer: number;
  /** How much the road turns around here, in radians, to either side. */
  readonly turn: number;
}

/** Metres between two calculated places. */
const STEP = 0.25;
/** Bends this close together count as one, from this far before the car to this far after it. */
const BEND_METRES = 3;
/** The driver looks at the line this far in front of the back wheels. */
const LOOK_METRES = 3.5;
/** As in car.ts. */
const MAX_STEER = 0.62;
/** The wheels turn all the way in this distance. */
const STEER_METRES = 1;

/** The loop through these places, on the right side of the roads. Undefined if no roads join them. */
export function findLoop({ roads }: Pick<World, "roads">, through: readonly Point[]): Loop | undefined {
  const routes = createRoutes(roads);
  const line: Point[] = [];
  for (const [i, from] of through.entries()) {
    const part = routes.between(from, through[(i + 1) % through.length]!);
    if (!part) return undefined;
    line.push(...part);
  }
  return createLoop(keepInLane(line, roads, CAR.width));
}

/**
 * The line must end where it starts, in the middle of a straight part. No car can follow its sharp
 * corners, so a driver tries it once here, and the loop is where that car went.
 */
export function createLoop(line: readonly Point[]): Loop {
  const driven = tryOut(spread(line));
  const count = driven.length;
  const step = STEP;
  const metres = count * step;
  const wrap = (i: number): number => ((i % count) + count) % count;
  const far = Math.round(BEND_METRES / step);
  const all = driven.map((place, i) => ({
    ...place,
    turn: Math.abs(shortTurn(driven[wrap(i + far)]!.heading - driven[wrap(i - far)]!.heading)),
  }));

  return {
    metres,
    at(along) {
      const place = along / step;
      const i = Math.floor(place);
      const t = place - i;
      const a = all[wrap(i)]!;
      const b = all[wrap(i + 1)]!;
      const mix = (from: number, to: number): number => from + (to - from) * t;
      return {
        x: mix(a.x, b.x),
        z: mix(a.z, b.z),
        heading: a.heading + shortTurn(b.heading - a.heading) * t,
        steer: mix(a.steer, b.steer),
        turn: mix(a.turn, b.turn),
      };
    },
  };
}

/** Drives a lap along these points, and returns a place for each step. */
function tryOut(points: readonly Point[]): (Placed & { steer: number })[] {
  const count = points.length;
  const at = (i: number): Point => points[i % count]!;
  const look = Math.round(LOOK_METRES / STEP);
  const most = (MAX_STEER / STEER_METRES) * STEP;
  let back = at(0);
  let heading = Math.atan2(at(1).x - back.x, back.z - at(1).z); // north is -z
  let steer = 0;
  let nearest = 0;
  const places: (Placed & { steer: number })[] = [];
  while (nearest < count) {
    places.push({ ...fromCar({ ...back, heading }, CAR.wheelbase / 2, 0), heading, steer });
    // Only a little further on, because the road may come back past the same place.
    for (let i = nearest + 1; i <= nearest + look; i++) {
      if (distance(at(i), back) < distance(at(nearest), back)) nearest = i;
    }
    const goal = at(nearest + look);
    const away = shortTurn(Math.atan2(goal.x - back.x, back.z - goal.z) - heading);
    // The circle from the back wheels to the goal.
    const wanted = Math.atan((2 * CAR.wheelbase * Math.sin(away)) / distance(goal, back));
    const limited = Math.max(-MAX_STEER, Math.min(MAX_STEER, wanted));
    steer += Math.max(-most, Math.min(most, limited - steer));
    const turn = (STEP * Math.tan(steer)) / CAR.wheelbase;
    back = fromCar({ ...back, heading: heading + turn / 2 }, STEP, 0);
    heading += turn;
  }
  return places;
}

/** Points at equal distances along a closed line, without repeating the first at the end. */
function spread(line: readonly Point[]): Point[] {
  const count = Math.round(lengthOf(line) / STEP);
  const step = lengthOf(line) / count;
  const points: Point[] = [];
  let before = 0; // metres to the start of this piece
  for (const [i, a] of line.entries()) {
    const b = line[(i + 1) % line.length]!;
    const length = distance(a, b);
    while (points.length < count && points.length * step < before + length) {
      const t = (points.length * step - before) / length;
      points.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });
    }
    before += length;
  }
  return points;
}

/** With the way back from the last point to the first. */
function lengthOf(line: readonly Point[]): number {
  return line.reduce((sum, p, i) => sum + distance(p, line[(i + 1) % line.length]!), 0);
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

/** The same turn the short way round: from -PI to PI. */
function shortTurn(angle: number): number {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

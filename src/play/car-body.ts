import type { Bounds, Collider, Point } from "../contracts/world";

/** In metres, like a small family car. */
export const CAR = { length: 3.8, width: 1.6, height: 1.45, wheelbase: 2.4, track: 1.35 };

/** The corners are round, so that the car slides off the corner of a house instead of hooking on it. */
const ROUNDING = 0.3;
const HALF_LENGTH = CAR.length / 2 - ROUNDING;
const HALF_WIDTH = CAR.width / 2 - ROUNDING;
// How easily a push at the end of the car turns it: that of an even block.
const TURN_WEIGHT = (CAR.length ** 2 + CAR.width ** 2) / 12;

// Pushing away from one wall can push into the next one, for example in a corner.
const MAX_PASSES = 10;
const TOLERANCE = 0.001;

/** The middle of the car, and where it points. Radians clockwise from north. */
export interface Placed extends Point {
  readonly heading: number;
}

/** Seen from the car: metres to the front and to the right of its middle. */
interface Local {
  readonly front: number;
  readonly right: number;
}

interface Touch {
  /** The place on the car, and the direction that leads away from the wall, one metre long. */
  readonly at: Local;
  readonly away: Local;
  readonly depth: number;
}

/** The place in the village that is this far to the front and to the right of the middle. */
export function fromCar({ x, z, heading }: Placed, front: number, right: number): Point {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return { x: x + sin * front + cos * right, z: z - cos * front + sin * right };
}

function toCar({ x, z, heading }: Placed, p: Point): Local {
  const sin = Math.sin(heading);
  const cos = Math.cos(heading);
  return {
    front: (p.x - x) * sin - (p.z - z) * cos,
    right: (p.x - x) * cos + (p.z - z) * sin,
  };
}

/** Distance from the outside of the car, without the round corners. 0 if the place is inside. */
export function metresFromCar(car: Placed, p: Point): number {
  const { front, right } = toCar(car, p);
  return Math.hypot(
    Math.max(0, Math.abs(front) - CAR.length / 2),
    Math.max(0, Math.abs(right) - CAR.width / 2),
  );
}

/** True if two cars are closer than this to each other, without the round corners. */
export function carsTouch(a: Placed, b: Placed, margin: number): boolean {
  return !isBeside(a, b, margin) && !isBeside(b, a, margin);
}

/** True if all of the other car is on one side of this one, at least this far away. */
function isBeside(car: Placed, other: Placed, margin: number): boolean {
  const corners = [-1, 1].flatMap((front) =>
    [-1, 1].map((right) => toCar(car, fromCar(other, (front * CAR.length) / 2, (right * CAR.width) / 2))),
  );
  const isOut = (along: (corner: Local) => number, half: number): boolean =>
    corners.every((corner) => along(corner) > half + margin) ||
    corners.every((corner) => along(corner) < -half - margin);
  return isOut(({ front }) => front, CAR.length / 2) || isOut(({ right }) => right, CAR.width / 2);
}

/** The car as something solid, for a person on foot. */
export function carCollider(car: Placed & { readonly y: number }): Collider {
  const front = CAR.length / 2;
  const right = CAR.width / 2;
  return {
    id: "car",
    footprint: [
      fromCar(car, front, -right),
      fromCar(car, front, right),
      fromCar(car, -front, right),
      fromCar(car, -front, -right),
    ],
    bottom: car.y - 1, // on a slope, one end is lower
    top: car.y + CAR.height,
  };
}

/** The buildings that the car can touch from here. It looks only at the box around each one. */
export function createNearby(colliders: readonly Collider[]): (p: Point) => Collider[] {
  const reach = CAR.length / 2 + 1;
  const boxes = colliders.map((collider) => {
    const xs = collider.footprint.map((p) => p.x);
    const zs = collider.footprint.map((p) => p.z);
    return {
      collider,
      minX: Math.min(...xs) - reach,
      maxX: Math.max(...xs) + reach,
      minZ: Math.min(...zs) - reach,
      maxZ: Math.max(...zs) + reach,
    };
  });
  return ({ x, z }) =>
    boxes
      .filter((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ)
      .map((b) => b.collider);
}

/**
 * Pushes the car out of the walls and back inside the bounds. A push at one end also turns it, so
 * that it ends up along the wall. Undefined if there is no room for it.
 * Every building counts as solid at any height: the ground below the car may be steep.
 */
export function pushOut(
  car: Placed,
  colliders: readonly Collider[],
  bounds: Bounds,
): { place: Placed; touched: boolean } | undefined {
  let place = car;
  let touched = false;
  for (let pass = 0; pass < MAX_PASSES; pass++) {
    let moved = false;
    for (const find of [
      (p: Placed) => touchBounds(p, bounds),
      ...colliders.map((c) => (p: Placed) => touchWalls(p, c.footprint)),
    ]) {
      const touch = find(place);
      if (touch === "inside") return undefined;
      if (!touch || touch.depth < TOLERANCE) continue;
      place = push(place, touch);
      moved = touched = true;
    }
    if (!moved) return { place, touched };
  }
  return undefined;
}

function push(car: Placed, { at, away, depth }: Touch): Placed {
  // Positive turns to the right.
  const lever = at.front * away.right - at.right * away.front;
  const turning = lever ** 2 / TURN_WEIGHT;
  const moved = depth / (1 + turning);
  const { x, z } = fromCar(car, away.front * moved, away.right * moved);
  return { x, z, heading: car.heading + (lever / TURN_WEIGHT) * moved };
}

function touchWalls(car: Placed, outline: readonly Point[]): Touch | "inside" | undefined {
  let nearest: { at: Local; wall: Local } | undefined;
  let distance = ROUNDING;
  const consider = (at: Local, wall: Local): void => {
    const d = Math.hypot(at.front - wall.front, at.right - wall.right);
    if (d >= distance) return;
    distance = d;
    nearest = { at, wall };
  };

  const corners = outline.map((p) => toCar(car, p));
  let a = corners.at(-1)!;
  for (const b of corners) {
    if (crosses(a, b)) return "inside";
    consider({ front: clamp(b.front, HALF_LENGTH), right: clamp(b.right, HALF_WIDTH) }, b);
    for (const front of [-HALF_LENGTH, HALF_LENGTH]) {
      for (const right of [-HALF_WIDTH, HALF_WIDTH]) {
        consider({ front, right }, nearestOnWall({ front, right }, a, b));
      }
    }
    a = b;
  }
  if (!nearest) return undefined;
  const { at, wall } = nearest;
  return {
    at,
    away: { front: (at.front - wall.front) / distance, right: (at.right - wall.right) / distance },
    depth: ROUNDING - distance,
  };
}

/** True if the wall goes through the car, not counting its round edge. */
function crosses(a: Local, b: Local): boolean {
  let from = 0;
  let to = 1;
  for (const [start, step, half] of [
    [a.front, b.front - a.front, HALF_LENGTH],
    [a.right, b.right - a.right, HALF_WIDTH],
  ] as const) {
    if (step === 0) {
      if (Math.abs(start) > half) return false;
      continue;
    }
    const first = (-half - start) / step;
    const second = (half - start) / step;
    from = Math.max(from, Math.min(first, second));
    to = Math.min(to, Math.max(first, second));
  }
  return from <= to;
}

function nearestOnWall(p: Local, a: Local, b: Local): Local {
  const front = b.front - a.front;
  const right = b.right - a.right;
  const squared = front * front + right * right;
  if (squared === 0) return a;
  const along = ((p.front - a.front) * front + (p.right - a.right) * right) / squared;
  const t = Math.min(1, Math.max(0, along));
  return { front: a.front + t * front, right: a.right + t * right };
}

function touchBounds(car: Placed, { minX, maxX, minZ, maxZ }: Bounds): Touch | undefined {
  let deepest: Touch | undefined;
  for (const front of [-HALF_LENGTH, HALF_LENGTH]) {
    for (const right of [-HALF_WIDTH, HALF_WIDTH]) {
      const p = fromCar(car, front, right);
      for (const [room, x, z] of [
        [p.x - minX, 1, 0],
        [maxX - p.x, -1, 0],
        [p.z - minZ, 0, 1],
        [maxZ - p.z, 0, -1],
      ] as const) {
        const depth = ROUNDING - room;
        if (depth <= (deepest?.depth ?? 0)) continue;
        const away = toCar({ x: 0, z: 0, heading: car.heading }, { x, z });
        deepest = { at: { front, right }, away, depth };
      }
    }
  }
  return deepest;
}

function clamp(value: number, limit: number): number {
  return Math.min(limit, Math.max(-limit, value));
}

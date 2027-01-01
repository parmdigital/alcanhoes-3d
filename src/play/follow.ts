import type { Point } from "../contracts/world";

/** A corner is turned gradually, from this far before it to this far after it. */
const TURN_METRES = 1;
/** Shorter than this, a piece of the route says nothing about the direction. */
const MIN_DIRECTION_METRES = 0.01;
const FULL_TURN = 2 * Math.PI;

export interface Followed extends Point {
  /** Radians clockwise from north, from 0 up to 2 PI. */
  readonly heading: number;
}

export interface Follower {
  /** Length of the whole route. */
  readonly metres: number;
  /** The place and the direction after this many metres. It stays at the start or the end. */
  at(travelled: number): Followed;
}

/** A straight part of the route. */
interface Piece {
  readonly from: Point;
  readonly to: Point;
  /** Metres from the start of the route to both ends of the piece. */
  readonly start: number;
  readonly end: number;
}

/** A part of the route with one direction. The parts follow each other without gaps. */
interface Direction {
  readonly start: number;
  readonly end: number;
  readonly heading: number;
}

/** For a person or a car that moves along a route, such as one from routes.ts. */
export function createFollower(route: readonly Point[]): Follower {
  const first = route[0];
  if (!first) throw new RangeError("A route needs at least one point");
  const only: Followed = { x: first.x, z: first.z, heading: 0 };
  const pieces = cut(route);
  const directions = directionsOf(pieces);
  const metres = pieces.at(-1)?.end ?? 0;

  return {
    metres,
    at(travelled) {
      const place = Math.min(Math.max(travelled, 0), metres);
      const piece = pieces.find(({ end }) => place <= end);
      if (!piece) return only;
      const { from, to, start, end } = piece;
      const t = (place - start) / (end - start);
      return {
        // Written like this, both ends are exact.
        x: from.x * (1 - t) + to.x * t,
        z: from.z * (1 - t) + to.z * t,
        heading: headingAround(directions, place, metres),
      };
    },
  };
}

function cut(route: readonly Point[]): Piece[] {
  const pieces: Piece[] = [];
  let from: Point | undefined;
  let start = 0;
  for (const { x, z } of route) {
    const to = { x, z };
    if (from) {
      const end = start + Math.hypot(x - from.x, z - from.z);
      // A repeated point has no direction. Leave it out.
      if (end === start) continue;
      pieces.push({ from, to, start, end });
      start = end;
    }
    from = to;
  }
  return pieces;
}

/**
 * Joins very short pieces to the next one. Without this, a hair in the wrong direction, such as
 * rounding can leave, would make a person turn right round.
 */
function directionsOf(pieces: readonly Piece[]): Direction[] {
  const directions: Direction[] = [];
  let from = pieces[0]?.from;
  let start = 0;
  for (const [i, { to, end }] of pieces.entries()) {
    if (!from) break;
    const far = Math.hypot(to.x - from.x, to.z - from.z) >= MIN_DIRECTION_METRES;
    const last = i === pieces.length - 1;
    const before = directions.at(-1);
    if (far || (last && !before)) {
      directions.push({ start, end, heading: Math.atan2(to.x - from.x, from.z - to.z) }); // north is -z
      from = to;
      start = end;
    } else if (last && before) {
      directions[directions.length - 1] = { ...before, end };
    }
  }
  return directions;
}

/**
 * The average direction of the road from 1 m behind to 1 m ahead. On a straight part that is its own
 * direction, and around a corner it changes evenly.
 */
function headingAround(directions: readonly Direction[], place: number, metres: number): number {
  const back = Math.max(0, place - TURN_METRES);
  const ahead = Math.min(metres, place + TURN_METRES);
  let first: number | undefined;
  let before = 0;
  let turned = 0; // since the first piece, adding up the turns
  let sum = 0;
  for (const { start, end, heading } of directions) {
    const length = Math.min(end, ahead) - Math.max(start, back);
    if (length <= 0) continue;
    if (first === undefined) first = heading;
    else turned += shortTurn(heading - before);
    before = heading;
    sum += turned * length;
  }
  return positive((first ?? 0) + sum / (ahead - back));
}

/** The same turn the short way round: from -PI to PI. */
function shortTurn(angle: number): number {
  const turn = positive(angle);
  return turn > Math.PI ? turn - FULL_TURN : turn;
}

function positive(angle: number): number {
  return ((angle % FULL_TURN) + FULL_TURN) % FULL_TURN;
}

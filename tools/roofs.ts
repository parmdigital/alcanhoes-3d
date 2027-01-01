import type { Point } from "../src/contracts/world";
import { cutOutline } from "../src/world/cut.ts";
import type { BuildingData, Corner, OutlineData, RoofData } from "../src/world/map-file";
import { roofHeight } from "../src/world/roofs.ts";

/** Altitudes at a place, in metres: of the ground, and of whatever is highest there. */
export interface Survey {
  ground(x: number, z: number): number;
  surface(x: number, z: number): number;
  /** The ground that the game draws. It is less exact, and past the edge of the area it is invented. */
  drawn(x: number, z: number): number;
}

/** A place on a roof. */
export interface Sample extends Point {
  readonly height: number;
}

const SAMPLE_STEP = 0.5; // as in the DGT files
/** Lower than this above the ground is a yard, a car or a bush, and not a roof. */
export const LOWEST_ROOF = 1.2;
/** With less of its outline covered by a roof, the height of a building is only an estimate. */
const LEAST_COVER = 0.2;
/** About the middle of all measured heights in the village. */
const USUAL_HEIGHT = 3.8;
/** A tree or a chimney counts as a mistake of at most this size. */
const LARGEST_ERROR = 1.5;
/** Steeper than any roof here. It would be a tree next to a wall. */
const STEEPEST = 1;
/** In metres. A more complicated roof must be at least this much closer to the measured one. */
const WORTH_A_SHAPE = 0.03;
/** An outline is only cut if the roof is worse than this, and if cutting it helps enough. */
const BAD_ROOF = 0.25;
const WORTH_A_CUT = { metres: 0.06, share: 0.2 };
/** Each part is at least this wide and has this many places: 10 square metres. */
const LEAST_WIDTH = 3.5;
const LEAST_SAMPLES = 40;

/**
 * Gives a building its roof. An outline that holds several houses is cut where the roof changes, so
 * it can become several buildings. The cuts are not the borders of the real properties.
 */
export function addRoofs({ id, footprint }: OutlineData, survey: Survey): BuildingData[] {
  const outline = footprint.map(([x, z]) => ({ x, z }));
  const places = placesIn(outline);
  const samples = places
    .map(({ x, z }) => ({ x, z, height: survey.surface(x, z) }))
    .filter(({ x, z, height }) => height - survey.ground(x, z) > LOWEST_ROOF);

  if (samples.length < Math.max(3, places.length * LEAST_COVER)) {
    const ground = alongOutline(outline).map((p) => survey.drawn(p.x, p.z));
    const altitude = ground.reduce((a, b) => a + b) / ground.length + USUAL_HEIGHT;
    const roof = aboveGround(flat(altitude, outline[0]!), outline, survey);
    return [{ id, footprint, roof, estimated: true }];
  }

  const directions = mainDirections(outline);
  const parts = cutWhereRoofChanges({ outline, samples }, directions);
  return parts.map((part, i) => ({
    id: parts.length === 1 ? id : `${id}/${i + 1}`,
    footprint: part.outline.map((p): Corner => [round(p.x, 100), round(p.z, 100)]),
    roof: aboveGround(bestRoof(part.samples, directions).roof, part.outline, survey, part.samples),
  }));
}

interface Part {
  readonly outline: readonly Point[];
  readonly samples: readonly Sample[];
}

function cutWhereRoofChanges(part: Part, directions: readonly Point[]): Part[] {
  const now = bestRoof(part.samples, directions).error;
  if (now <= BAD_ROOF) return [part];

  let best: { error: number; parts: Part[] } | undefined;
  for (const direction of directions) {
    const along = (p: Point): number => p.x * direction.x + p.z * direction.z;
    const { min, max } = range(part.samples.map(along));
    for (let at = min + LEAST_WIDTH; at <= max - LEAST_WIDTH; at++) {
      // A cut through a corner would leave a sliver.
      if (part.outline.some((p) => Math.abs(along(p) - at) < 0.05)) continue;
      const parts = cutOutline(part.outline, (p) => along(p) - at).map((outline) => ({
        outline,
        samples: part.samples.filter((s) => isInside(s, outline)),
      }));
      if (parts.some((p) => p.samples.length < LEAST_SAMPLES)) continue;
      const total = parts.reduce(
        (sum, p) => sum + bestRoof(p.samples, directions).error * p.samples.length,
        0,
      );
      const error = total / part.samples.length;
      if (!best || error < best.error) best = { error, parts };
    }
  }
  if (!best || now - best.error < Math.max(WORTH_A_CUT.metres, now * WORTH_A_CUT.share)) return [part];
  return best.parts.flatMap((p) => cutWhereRoofChanges(p, directions));
}

/** The simplest roof that is about as close to the measured one as any other. */
export function bestRoof(
  samples: readonly Sample[],
  directions: readonly Point[],
): { roof: RoofData; error: number } {
  const heights = samples.map((s) => s.height);
  const middle = { x: average(samples.map((s) => s.x)), z: average(samples.map((s) => s.z)) };
  const roof = flat(median(heights), middle);
  let best = { roof, error: meanError(roof, samples) };
  const consider = (kind: RoofData["kind"], at: Point, direction: Point, line: Line): void => {
    if (Math.abs(line.slope) > STEEPEST) return;
    const fall: Corner = [-line.slope * direction.x, -line.slope * direction.z];
    const candidate: RoofData = { kind, altitude: line.start, at: [at.x, at.z], fall };
    const error = meanError(candidate, samples);
    if (error < best.error - (best.roof.kind === kind ? 0 : WORTH_A_SHAPE)) best = { roof: candidate, error };
  };

  for (const direction of directions) {
    const from = (at: Point) => (p: Point) => (p.x - at.x) * direction.x + (p.z - at.z) * direction.z;
    consider("single", middle, direction, fitMost(samples.map(from(middle)), heights));
  }
  for (const direction of directions) {
    const across = samples.map((p) => (p.x - middle.x) * direction.x + (p.z - middle.z) * direction.z);
    const { min, max } = range(across);
    for (const share of [0.3, 0.4, 0.5, 0.6, 0.7]) {
      const place = min + (max - min) * share;
      const ridge = { x: middle.x + place * direction.x, z: middle.z + place * direction.z };
      const line = fitMost(across.map((a) => Math.abs(a - place)), heights);
      // A positive slope is a valley, not a ridge.
      if (line.slope < 0) consider("gable", ridge, direction, line);
    }
  }
  return best;
}

/** The mean distance between a roof and the measured heights, in metres. */
export function meanError(roof: RoofData, samples: readonly Sample[]): number {
  let sum = 0;
  for (const s of samples) sum += Math.min(LARGEST_ERROR, Math.abs(roofHeight(roof, s) - s.height));
  return sum / samples.length;
}

/** No roof may go into the ground, not even at the highest corner of a slope. */
function aboveGround(
  roof: RoofData,
  outline: readonly Point[],
  survey: Survey,
  samples: readonly Sample[] = [],
): RoofData {
  const walls = alongOutline(outline);
  const missing = (r: RoofData): number =>
    Math.max(0, ...walls.map((p) => survey.drawn(p.x, p.z) + LOWEST_ROOF - roofHeight(r, p)));
  const safe =
    missing(roof) > 0 && samples.length > 0 ? flat(median(samples.map((s) => s.height)), samples[0]!) : roof;
  return {
    kind: safe.kind,
    altitude: round(safe.altitude + missing(safe), 100),
    at: [round(safe.at[0], 100), round(safe.at[1], 100)],
    fall: [round(safe.fall[0], 10_000), round(safe.fall[1], 10_000)],
  };
}

function flat(altitude: number, at: Point): RoofData {
  return { kind: "flat", altitude, at: [at.x, at.z], fall: [0, 0] };
}

/** Along the longest wall, and across it. */
function mainDirections(outline: readonly Point[]): Point[] {
  const walls = outline.map((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return { x: b.x - a.x, z: b.z - a.z, length: Math.hypot(b.x - a.x, b.z - a.z) };
  });
  const { x, z, length } = walls.reduce((a, b) => (b.length > a.length ? b : a));
  return [
    { x: x / length, z: z / length },
    { x: -z / length, z: x / length },
  ];
}

/** The middle of every pixel of the DGT files that is inside the outline. */
export function placesIn(outline: readonly Point[]): Point[] {
  const xs = range(outline.map((p) => p.x));
  const zs = range(outline.map((p) => p.z));
  const first = (min: number): number => Math.floor(min / SAMPLE_STEP) * SAMPLE_STEP + SAMPLE_STEP / 2;
  const places: Point[] = [];
  for (let x = first(xs.min); x < xs.max; x += SAMPLE_STEP) {
    for (let z = first(zs.min); z < zs.max; z += SAMPLE_STEP) {
      if (isInside({ x, z }, outline)) places.push({ x, z });
    }
  }
  return places;
}

function alongOutline(outline: readonly Point[]): Point[] {
  return outline.flatMap((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / SAMPLE_STEP);
    return Array.from({ length: steps }, (_, n) => ({
      x: a.x + ((b.x - a.x) * n) / steps,
      z: a.z + ((b.z - a.z) * n) / steps,
    }));
  });
}

/** Counts the walls to the east. An odd number means that the place is inside. */
function isInside(p: Point, outline: readonly Point[]): boolean {
  let inside = false;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    if (a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) inside = !inside;
  });
  return inside;
}

interface Line {
  /** The value where x is 0. */
  readonly start: number;
  readonly slope: number;
}

/** A straight line through most of the values. Trees and chimneys must not pull it up. */
function fitMost(x: readonly number[], y: readonly number[]): Line {
  const first = fitLine(x, y);
  const errors = x.map((value, i) => Math.abs(first.start + first.slope * value - y[i]!));
  const limit = inOrder(errors)[Math.floor(errors.length * 0.8)]!;
  const near = (_: number, i: number): boolean => errors[i]! <= limit;
  return fitLine(x.filter(near), y.filter(near));
}

/** The straight line with the smallest squared errors. */
function fitLine(x: readonly number[], y: readonly number[]): Line {
  const middleX = average(x);
  const middleY = average(y);
  let together = 0;
  let squared = 0;
  x.forEach((value, i) => {
    together += (value - middleX) * (y[i]! - middleY);
    squared += (value - middleX) ** 2;
  });
  const slope = squared === 0 ? 0 : together / squared;
  return { start: middleY - slope * middleX, slope };
}

function average(values: readonly number[]): number {
  return values.reduce((a, b) => a + b, 0) / values.length;
}

export function median(values: readonly number[]): number {
  return inOrder(values)[Math.floor(values.length / 2)]!;
}

/** From small to large. Much faster than sorting a normal list, and there are very many of them. */
function inOrder(values: readonly number[]): Float64Array {
  return Float64Array.from(values).sort();
}

function range(values: readonly number[]): { min: number; max: number } {
  return values.reduce(
    ({ min, max }, v) => ({ min: Math.min(min, v), max: Math.max(max, v) }),
    { min: Infinity, max: -Infinity },
  );
}

function round(value: number, parts: number): number {
  return Math.round(value * parts) / parts + 0; // + 0 turns -0 into 0
}

import type { Bounds, Point } from "../src/contracts/world";
import type { Corner, OutlineData } from "../src/world/map-file";
import { cleanOutline } from "./outline.ts";
import { median, placesIn, type Survey } from "./roofs.ts";

/** A roof in the LiDAR that is on no outline of the map. */
export interface FoundRoof extends OutlineData {
  readonly squareMetres: number;
  /** Above the ground, in metres. */
  readonly height: number;
}

const CELL = 0.5; // as in the DGT files
const LOWEST = 1.8;
/** A roof is smooth and a tree is not: how far a place may be from the plane of its neighbours. */
const ROUGHEST = 0.1;
/** Narrower than this is the edge of a neighbour's roof, or a wall. */
const LEAST_WIDTH_CELLS = 5;
const LEAST_SQUARE_METRES = 8;
/** A shape that fills this much of a rectangle is taken to be one. */
const NEARLY_A_RECTANGLE = 0.85;
/** In squares. Steps smaller than this come from the squares, and not from the building. */
const SMALLEST_STEP = 1.5;

/** Largest first. */
export function findMissingRoofs(
  known: readonly (readonly Point[])[],
  survey: Survey,
  area: Bounds,
): FoundRoof[] {
  const grid = new Cells(area);
  const taken = grid.empty();
  for (const outline of known) for (const place of placesIn(outline)) grid.set(taken, place);

  const high = grid.where((x, z) => survey.surface(x, z) - survey.ground(x, z) > LOWEST, taken);
  const smooth = grid.where((x, z) => high[grid.index({ x, z })!] === 1 && roughness(x, z, survey) < ROUGHEST);
  // Next to an edge nothing is smooth, so the edge itself is put back. Then narrow strips go.
  const whole = grid.grown(smooth, high);
  // The corners of a building that stands at an angle are narrow too, so those are put back.
  const wide = grid.grown(grid.grown(grid.withoutNarrow(whole, LEAST_WIDTH_CELLS), whole), whole);

  return grid
    .groups(wide)
    .filter((cells) => cells.length * CELL * CELL >= LEAST_SQUARE_METRES)
    .flatMap((cells) => {
      const outline = cleanOutline(outlineOf(cells, grid));
      if (!outline) return [];
      const places = cells.map((cell) => grid.place(cell));
      const xs = outline.map((p) => p.x);
      const zs = outline.map((p) => p.z);
      const x = Math.round((Math.min(...xs) + Math.max(...xs)) / 2);
      const z = Math.round((Math.min(...zs) + Math.max(...zs)) / 2);
      return {
        id: `m${x},${z}`,
        squareMetres: Math.round(cells.length * CELL * CELL),
        height: round(median(places.map((p) => survey.surface(p.x, p.z) - survey.ground(p.x, p.z))), 10),
        footprint: outline.map((p): Corner => [round(p.x, 100), round(p.z, 100)]),
      };
    })
    .sort((a, b) => b.squareMetres - a.squareMetres || (a.id < b.id ? -1 : 1));
}

/** How far the surface is from a plane, in a square of 3 by 3 places. */
function roughness(x: number, z: number, { surface }: Survey): number {
  const around: [number, number, number][] = [];
  for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) around.push([a, b, surface(x + a * CELL, z + b * CELL)]);
  const mean = around.reduce((sum, [, , h]) => sum + h, 0) / 9;
  const east = around.reduce((sum, [a, , h]) => sum + a * h, 0) / 6;
  const south = around.reduce((sum, [, b, h]) => sum + b * h, 0) / 6;
  return Math.sqrt(around.reduce((sum, [a, b, h]) => sum + (h - mean - a * east - b * south) ** 2, 0) / 9);
}

/** Squares of half a metre over the area. A set of them is a list with a 1 for each that is in it. */
class Cells {
  readonly #area: Bounds;
  readonly columns: number;
  readonly rows: number;

  constructor(area: Bounds) {
    this.#area = area;
    this.columns = Math.round((area.maxX - area.minX) / CELL);
    this.rows = Math.round((area.maxZ - area.minZ) / CELL);
  }

  empty(): Uint8Array {
    return new Uint8Array(this.columns * this.rows);
  }

  place(index: number): Point {
    return {
      x: this.#area.minX + ((index % this.columns) + 0.5) * CELL,
      z: this.#area.minZ + (Math.floor(index / this.columns) + 0.5) * CELL,
    };
  }

  index({ x, z }: Point): number | undefined {
    const column = Math.floor((x - this.#area.minX) / CELL);
    const row = Math.floor((z - this.#area.minZ) / CELL);
    return this.#at(column, row);
  }

  set(cells: Uint8Array, place: Point): void {
    const index = this.index(place);
    if (index !== undefined) cells[index] = 1;
  }

  where(test: (x: number, z: number) => boolean, except?: Uint8Array): Uint8Array {
    return this.empty().map((_, i) => {
      const { x, z } = this.place(i);
      return !except?.[i] && test(x, z) ? 1 : 0;
    });
  }

  /** Adds the neighbours that are also in `limit`. */
  grown(cells: Uint8Array, limit: Uint8Array): Uint8Array {
    return cells.map((_, i) => (limit[i] && this.#square(i, -1, 1).some((n) => n >= 0 && cells[n]) ? 1 : 0));
  }

  /** Keeps only the cells that are in some full square of `size` by `size` cells. */
  withoutNarrow(cells: Uint8Array, size: number): Uint8Array {
    const kept = this.empty();
    cells.forEach((_, i) => {
      const square = this.#square(i, 0, size - 1);
      if (square.every((n) => n >= 0 && cells[n])) for (const n of square) kept[n] = 1;
    });
    return kept;
  }

  /** The cells that touch each other, side by side. */
  groups(cells: Uint8Array): number[][] {
    const left = cells.slice();
    const groups: number[][] = [];
    left.forEach((isIn, start) => {
      if (!isIn || !left[start]) return;
      const group = [start];
      left[start] = 0;
      for (const cell of group) {
        for (const next of this.sides(cell)) {
          if (next === undefined || !left[next]) continue;
          left[next] = 0;
          group.push(next);
        }
      }
      groups.push(group);
    });
    return groups;
  }

  /** North, east, south and west of a cell. */
  sides(index: number): (number | undefined)[] {
    const column = index % this.columns;
    const row = Math.floor(index / this.columns);
    return [
      this.#at(column, row - 1),
      this.#at(column + 1, row),
      this.#at(column, row + 1),
      this.#at(column - 1, row),
    ];
  }

  #at(column: number, row: number): number | undefined {
    return column >= 0 && row >= 0 && column < this.columns && row < this.rows
      ? row * this.columns + column
      : undefined;
  }

  /** -1 for cells outside the area. */
  #square(index: number, from: number, to: number): number[] {
    const column = index % this.columns;
    const row = Math.floor(index / this.columns);
    const square: number[] = [];
    for (let r = from; r <= to; r++) {
      for (let c = from; c <= to; c++) square.push(this.#at(column + c, row + r) ?? -1);
    }
    return square;
  }
}

/** A rectangle if it is nearly one. Otherwise a shape with its walls along the same two directions. */
function outlineOf(cells: readonly number[], grid: Cells): Point[] {
  const { area, corners, degrees } = smallestRectangle(cells.map((cell) => grid.place(cell)));
  if (cells.length * CELL * CELL >= area * NEARLY_A_RECTANGLE) return corners;

  const { along, back } = turn(degrees);
  const isIn = new Set<number | undefined>(cells);
  const origin = along(corners[0]!);
  const size = along(corners[2]!);
  const squares = new Set<string>();
  const place = (column: number, row: number): Point =>
    back({ x: origin.x + column * CELL, z: origin.z + row * CELL });
  for (let column = 0; column * CELL < size.x - origin.x; column++) {
    for (let row = 0; row * CELL < size.z - origin.z; row++) {
      if (isIn.has(grid.index(place(column + 0.5, row + 0.5)))) squares.add(`${column},${row}`);
    }
  }
  // First fills notches narrower than 1 m, and then takes off points that are as narrow.
  const filled = shrunk(grownAll(squares));
  const smooth = grownAll(shrunk(filled));
  return simplify(trace(smooth)).map((p) => place(p.x, p.z));
}

const AROUND = [-1, 0, 1].flatMap((x) => [-1, 0, 1].map((z) => [x, z] as const));

function around(square: string): string[] {
  const [x, z] = square.split(",").map(Number) as [number, number];
  return AROUND.map(([dx, dz]) => `${x + dx},${z + dz}`);
}

/** With all the squares around it. */
function grownAll(squares: ReadonlySet<string>): Set<string> {
  return new Set([...squares].flatMap(around));
}

/** Without the squares at the edge. */
function shrunk(squares: ReadonlySet<string>): Set<string> {
  return new Set([...squares].filter((square) => around(square).every((s) => squares.has(s))));
}

/** To a map that is turned by some degrees, and back. */
function turn(degrees: number): { along: (p: Point) => Point; back: (p: Point) => Point } {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  return {
    along: ({ x, z }) => ({ x: x * cos + z * sin, z: z * cos - x * sin }),
    back: ({ x, z }) => ({ x: x * cos - z * sin, z: x * sin + z * cos }),
  };
}

function smallestRectangle(places: readonly Point[]): {
  area: number;
  corners: Point[];
  degrees: number;
} {
  let best: { area: number; corners: Point[]; degrees: number } | undefined;
  for (let degrees = 0; degrees < 90; degrees++) {
    const { along, back } = turn(degrees);
    const turned = places.map(along);
    // The places are the middles of the cells.
    const x1 = Math.min(...turned.map((p) => p.x)) - CELL / 2;
    const x2 = Math.max(...turned.map((p) => p.x)) + CELL / 2;
    const z1 = Math.min(...turned.map((p) => p.z)) - CELL / 2;
    const z2 = Math.max(...turned.map((p) => p.z)) + CELL / 2;
    const area = (x2 - x1) * (z2 - z1);
    if (best && area >= best.area) continue;
    const corners = [back({ x: x1, z: z1 }), back({ x: x2, z: z1 }), back({ x: x2, z: z2 }), back({ x: x1, z: z2 })];
    best = { area, corners, degrees };
  }
  return best!;
}

/** The outer edge of a group of squares, in squares. Holes, such as a chimney, are left out. */
function trace(squares: ReadonlySet<string>): Point[] {
  const key = (p: Point): string => `${p.x},${p.z}`;
  const edges = new Map<string, { from: Point; to: Point }[]>();
  // For each side of a square: the neighbour there, and the two corners, always clockwise.
  const sides = [
    [0, -1, 0, 0, 1, 0],
    [1, 0, 1, 0, 1, 1],
    [0, 1, 1, 1, 0, 1],
    [-1, 0, 0, 1, 0, 0],
  ] as const;
  for (const square of squares) {
    const [x, z] = square.split(",").map(Number) as [number, number];
    for (const [nx, nz, x1, z1, x2, z2] of sides) {
      if (squares.has(`${x + nx},${z + nz}`)) continue;
      const edge = { from: { x: x + x1, z: z + z1 }, to: { x: x + x2, z: z + z2 } };
      edges.set(key(edge.from), [...(edges.get(key(edge.from)) ?? []), edge]);
    }
  }

  const loops: Point[][] = [];
  for (const starts of edges.values()) {
    while (starts.length > 0) {
      const loop: Point[] = [];
      let edge = starts.pop();
      while (edge) {
        loop.push(edge.from);
        const { from, to }: { from: Point; to: Point } = edge;
        const next = edges.get(key(to)) ?? [];
        // Where two squares touch only at a corner, turn right, to stay on the same square.
        const right = next.findIndex((n) => n.to.x - to.x === -(to.z - from.z) && n.to.z - to.z === to.x - from.x);
        edge = next.splice(Math.max(right, 0), 1)[0];
      }
      loops.push(loop);
    }
  }
  return loops.reduce((a, b) => (signedArea(b) > signedArea(a) ? b : a));
}

/** Takes out the steps of the cells: no corner that is left out is further away than the limit. */
function simplify(loop: readonly Point[]): Point[] {
  const first = loop[0]!;
  const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.z - b.z);
  const far = loop.reduce((best, p, i) => (distance(p, first) > distance(loop[best]!, first) ? i : best), 0);
  // The two points that are furthest apart are real corners.
  const start = loop.reduce((best, p, i) => (distance(p, loop[far]!) > distance(loop[best]!, loop[far]!) ? i : best), 0);
  const turned = [...loop.slice(start), ...loop.slice(0, start), loop[start]!];
  const middle = (far - start + loop.length) % loop.length;
  return [
    ...simplifyLine(turned.slice(0, middle + 1)).slice(0, -1),
    ...simplifyLine(turned.slice(middle)).slice(0, -1),
  ];
}

function simplifyLine(line: readonly Point[]): Point[] {
  const a = line[0]!;
  const b = line.at(-1)!;
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  let worst = 0;
  let index = 0;
  line.forEach((p, i) => {
    const away = Math.abs((b.x - a.x) * (p.z - a.z) - (b.z - a.z) * (p.x - a.x)) / length;
    if (away > worst) [worst, index] = [away, i];
  });
  if (worst <= SMALLEST_STEP) return [a, b];
  return [...simplifyLine(line.slice(0, index + 1)).slice(0, -1), ...simplifyLine(line.slice(index))];
}

function signedArea(loop: readonly Point[]): number {
  return loop.reduce((sum, a, i) => {
    const b = loop[(i + 1) % loop.length]!;
    return sum + (a.x * b.z - b.x * a.z) / 2;
  }, 0);
}

function round(value: number, parts: number): number {
  return Math.round(value * parts) / parts + 0; // + 0 turns -0 into 0
}

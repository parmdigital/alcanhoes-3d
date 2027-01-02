import type * as THREE from "three";
import type { Collider, Landmark } from "../contracts/world";
import { arch, box, createSolids, type Face, type Frame, type Pen, type Solids, type Spot, toWorld } from "./solids";
import { createRandom } from "./styles";

// Igreja de Santa Marta. u goes along the church from the front, which looks west, and v from its
// north side to the south side, where the tower is. Places and heights come from the DGT LiDAR and
// were checked on the aerial photo. Doors, windows and stones come from photos that the human took,
// and can be wrong by 10 to 20 cm. Nobody has photographed the north side: nothing is drawn there.

const FRAME: Frame = { origin: { x: -26.73, z: -19.49 }, along: { x: 0.9644, z: 0.2645 }, floor: 64.3 };

/** In public/data/buildings.json it is a plain block. This file draws it instead. */
export const CHURCH_BUILDING = "b-17,-9";

const WHITE = 0xf1eee6;
const BAND = 0xc6b49d;
const STONE = 0xb3a78f;
const MOULDING = 0x9d8f7a;
const WOOD = 0x8a3e1b;
const DARK_WOOD = 0x6d2e12;
const GLASS = 0x46525c;
const BARS = 0xe6e3da;
const TILES = 0xb9694a;
const BELL = 0x38372f;
const YOKE = 0xa3262c;
const CLOCK = 0xd8cfc6;
const IRON = 0x2c3133;

/** Walls start below the ground, which is lowest at the north-east corner. */
const BASE = -1.3;
const BAND_TOP = 0.55;

const FRONT = { u: -0.9, from: 2.2, to: 10.7, thick: 0.7 };
/** The height of the front at its sides, and what the round part in the middle adds. */
const FRONT_TOP = 8.1;
const ROUND = { middle: 6.95, half: 2.85, rise: 0.95 };
const CLOCK_HALF = 0.62;
const TOWER = { west: -1.1, east: 3, north: 10.7, south: 14.6, top: 11.9 };
const NAVE = { south: 12.1, east: 20.6 };
/** The part with the altar is narrower on the south side. */
const CHANCEL = { south: 10, east: 22.9 };
/** The lower part along the north side, and the piece that sticks out of it. */
const AISLE = { west: 0.7, north: 0 };
const ANNEX = { west: 15.2, north: -2.7 };

/** The roof is steep near the ridge and flatter lower down. Every line runs along the church. */
const ROOF = [[-2.7, 4.5], [0, 5], [3.4, 6.1], [7.3, 8.75], [10.6, 6.35], [12.1, 5.65]] as const;
const RIDGE = 7.3;
const EAVE = 0.35;
const THICK = 0.08;

const WEST = -1;
const facing = (u: number, v: number, outU: number, outV: number): Face => ({ u, v, out: [outU, outV] });

/** Height of the roof above the floor. Past its edges it goes straight on. */
export function churchRoofAt(v: number): number {
  const i = Math.max(1, ROOF.findIndex(([at], n) => n > 0 && (v <= at || n === ROOF.length - 1)));
  const [[v0, y0], [v1, y1]] = [ROOF[i - 1]!, ROOF[i]!];
  return y0 + ((v - v0) / (v1 - v0)) * (y1 - y0);
}

/** What the player and the cars cannot go through. */
export function churchColliders(): Collider[] {
  const solid = (id: string, top: number, corners: readonly Spot[]): Collider => ({
    id: `church/${id}`,
    footprint: corners.map(([u, v]) => toWorld(FRAME, u, v)),
    bottom: FRAME.floor + BASE,
    top: FRAME.floor + top,
  });
  return [
    solid("nave", FRONT_TOP + ROUND.rise, [
      [FRONT.u, FRONT.from], [AISLE.west, FRONT.from], [AISLE.west, AISLE.north], [ANNEX.west, AISLE.north],
      [ANNEX.west, ANNEX.north], [CHANCEL.east, ANNEX.north], [CHANCEL.east, CHANCEL.south],
      [NAVE.east, CHANCEL.south], [NAVE.east, NAVE.south], [TOWER.east, NAVE.south],
      [TOWER.east, TOWER.north], [FRONT.u, TOWER.north],
    ]),
    solid("tower", 13.4, [
      [TOWER.west, TOWER.north], [TOWER.east, TOWER.north], [TOWER.east, TOWER.south], [TOWER.west, TOWER.south],
    ]),
  ];
}

/** In front of the main door. */
export const CHURCH: Landmark = { id: "igreja-santa-marta", name: "Igreja de Santa Marta", ...toWorld(FRAME, -3, ROUND.middle) };

export function drawChurch(): THREE.Mesh {
  const solids = createSolids(FRAME);
  drawRoof(solids);
  drawFront(solids);
  drawTower(solids);
  drawSouth(solids);
  drawEast(solids);
  drawNorth(solids);
  return solids.toMesh("church");
}

function drawFront(solids: Solids): void {
  const pen = solids.on(facing(FRONT.u, 0, WEST, 0)); // x is v
  const line = frontLine();
  pen.block(WHITE, [[FRONT.from, BASE], [FRONT.to, BASE], ...[...line].reverse()], -FRONT.thick, 0, { hasBack: true });
  pen.panel(BAND, box(FRONT.from, FRONT.to, BASE, BAND_TOP), 0.03);
  stones(pen, "front", FRONT.from, FRONT.from + 0.9, FRONT_TOP - 0.4);

  // Two mouldings follow the round top, and a thin one below them.
  const moulding = (high: number, low: number, out: number): void => {
    const ends = line.map(([x, y], i): Spot => [i === 0 ? x - out : x, y]);
    const lower = ends.map(([x, y]): Spot => [x, y + low]);
    pen.block(MOULDING, [...lower, ...ends.map(([x, y]): Spot => [x, y + high]).reverse()], -FRONT.thick - out, out, { hasBack: true });
  };
  moulding(0.06, -0.14, 0.32);
  moulding(-0.14, -0.3, 0.2);
  moulding(-0.46, -0.56, 0.08);

  mainDoor(pen, ROUND.middle);
  window(pen, ROUND.middle, 4.15, 5.85, { width: 0.84, frame: 0.19, columns: 6, rows: 6 });
  // A small closed arch above the window, and the oval hole near the top.
  const overWindow = [arch(6.42, 7.48, 6.04, 6.74), arch(6.55, 7.35, 6.06, 6.6)];
  pen.block(STONE, overWindow[0]!, 0, 0.07, { holes: [overWindow[1]!] });
  pen.block(STONE, oval(ROUND.middle, 7.85, 0.36, 0.24), 0, 0.07);
  pen.panel(IRON, oval(ROUND.middle, 7.85, 0.23, 0.12), 0.1);

  // What is left of an older wall, beside the door.
  for (const [n, wide] of [0.38, 0.72, 0.4, 0.72, 0.42, 0.66].entries()) {
    pen.block(STONE, box(5.55 - wide, 5.55, 0.55 + n * 0.44, 0.97 + n * 0.44), 0, 0.04);
  }
  pen.block(BARS, box(3.35, 4.5, 1.25, 1.95), 0, 0.14); // the notice board
  pen.panel(0xa9a391, box(3.42, 4.43, 1.32, 1.88), 0.145);
  for (const x of [3.4, 4.41]) pen.block(BARS, box(x, x + 0.04, BASE, 1.25), 0.04, 0.1);

  const u = FRONT.u + FRONT.thick / 2;
  pointedStone(solids, u, FRONT.from + 0.35, FRONT_TOP + 0.06, 1);
  // The cross.
  const top = FRONT_TOP + ROUND.rise;
  const cross = solids.on(facing(u - 0.07, 0, WEST, 0));
  const piece = (x: number, y0: number, y1: number): void =>
    cross.block(STONE, box(ROUND.middle - x, ROUND.middle + x, y0, y1), -0.14, 0, { hasBack: true });
  piece(0.3, top, top + 0.18);
  piece(0.07, top + 0.18, top + 1.25);
  piece(0.36, top + 0.82, top + 0.96);
}

/** The upper edge of the front from left to right: level, then round, then level again. */
function frontLine(): Spot[] {
  const { middle, half, rise } = ROUND;
  const STEPS = 20;
  const TURN = 0.88; // from here on it bends the other way, to end level
  const round = Array.from({ length: STEPS + 1 }, (_, i): Spot => {
    const t = (2 * i) / STEPS - 1;
    const part = Math.abs(t) < TURN ? 1 - (t * t) / TURN : (1 - Math.abs(t)) ** 2 / (1 - TURN);
    return [middle + t * half, FRONT_TOP + rise * part];
  });
  return [[FRONT.from, FRONT_TOP], ...round, [FRONT.to, FRONT_TOP]];
}

function drawTower(solids: Solids): void {
  const { west, east, north, south, top } = TOWER;
  const deep = east - west;
  const wide = south - north;
  const sides = [
    { face: facing(west, north, WEST, 0), width: wide },
    { face: facing(west, south, 0, 1), width: deep },
    { face: facing(east, south, 1, 0), width: wide },
    { face: facing(east, north, 0, -1), width: deep },
  ];
  const DEEP = 0.5;
  const PILLAR = 0.8;
  for (const [i, { face, width }] of sides.entries()) {
    const pen = solids.on(face);
    const middle = width / 2;
    pen.panel(WHITE, box(0, width, BASE, FRONT_TOP), 0);
    if (i < 2) pen.panel(BAND, box(0, width, BASE, BAND_TOP), 0.03);

    const hole = arch(middle - 0.56, middle + 0.56, 8.95, 11.15);
    pen.block(WHITE, box(0, width, FRONT_TOP, top), -DEEP, 0, { holes: [hole], hasBack: true });
    pen.block(STONE, arch(middle - 0.72, middle + 0.72, 8.83, 11.31), 0, 0.07, { holes: [hole] });
    for (const x of [middle - 0.78, middle + 0.56]) pen.block(MOULDING, box(x, x + 0.22, 10.5, 10.6), 0, 0.12);

    for (const [name, x] of [["left", 0], ["right", width - PILLAR]] as const) {
      if (i < 3) stones(pen, `tower ${i} ${name}`, x, x + PILLAR, FRONT_TOP - 0.3);
      stones(pen, `belfry ${i} ${name}`, x, x + PILLAR, top, FRONT_TOP);
      if (i < 2) {
        // The corners stand on a wider foot.
        const [x0, x1] = name === "left" ? [-0.14, PILLAR + 0.08] : [width - PILLAR - 0.08, width + 0.14];
        pen.block(STONE, box(x0, x1, BASE, 0.62), 0, 0.14);
        pen.block(MOULDING, box(x0 - 0.04, x1 + 0.04, 0.62, 0.76), 0, 0.18);
      }
    }
    const moulding = (y0: number, y1: number, out: number): void => {
      // On the south side, the clock is in the middle of the upper ones.
      const parts = i === 1 && y0 >= top ? [[-out, middle - CLOCK_HALF], [middle + CLOCK_HALF, width + out]] : [[-out, width + out]];
      for (const [x0, x1] of parts) pen.block(MOULDING, box(x0!, x1!, y0, y1), -0.1, out);
    };
    moulding(FRONT_TOP - 0.14, FRONT_TOP + 0.06, 0.32);
    moulding(FRONT_TOP - 0.3, FRONT_TOP - 0.14, 0.2);
    moulding(top + 0.3, top + 0.5, 0.36);
    moulding(top, top + 0.3, 0.2);
  }

  const front = solids.on(sides[0]!.face);
  for (const y of [1.95, 4.75]) window(front, 2.08, y, y + 0.95, { width: 0.42, frame: 0.14, columns: 1, rows: 1 });

  // Inside, behind the openings.
  solids.quad(STONE, [west, 8.85, south], [east, 8.85, south], [east, 8.85, north], [west, 8.85, north]);
  solids.quad(MOULDING, [west, top - 0.1, north], [east, top - 0.1, north], [east, top - 0.1, south], [west, top - 0.1, south]);
  const middleU = (west + east) / 2;
  const middleV = (north + south) / 2;
  bell(solids, west + 0.75, middleV, true);
  bell(solids, middleU, south - 0.75, false);

  // The low dome, and a stone on each corner.
  solids.quad(STONE, [west, top + 0.45, south], [east, top + 0.45, south], [east, top + 0.45, north], [west, top + 0.45, north]);
  solids.turned(WHITE, middleU, middleV, [[1.75, top + 0.45], [1.45, 13], [0.8, 13.45], [0, 13.6]], 12);
  for (const u of [west + 0.25, east - 0.25]) {
    for (const v of [north + 0.25, south - 0.25]) pointedStone(solids, u, v, top + 0.45, 0.8);
  }

  // The clock: a square stone with painted hours, over the opening on the south side.
  const clock = solids.on(sides[1]!.face);
  const [x, y] = [deep / 2, top - 0.1];
  clock.block(CLOCK, box(x - CLOCK_HALF, x + CLOCK_HALF, y - CLOCK_HALF, y + CLOCK_HALF), -0.1, 0.16, { hasBack: true });
  for (let hour = 0; hour < 12; hour++) {
    const angle = (hour / 12) * 2 * Math.PI;
    const [hourX, hourY] = [x + 0.48 * Math.sin(angle), y + 0.48 * Math.cos(angle)];
    clock.panel(IRON, box(hourX - 0.035, hourX + 0.035, hourY - 0.055, hourY + 0.055), 0.17);
  }
  clock.panel(IRON, [[x + 0.02, y - 0.03], [x - 0.37, y + 0.16], [x - 0.02, y + 0.03]], 0.18);
  clock.panel(IRON, [[x + 0.01, y - 0.03], [x + 0.3, y - 0.22], [x + 0.03, y + 0.02]], 0.18);
}

function drawSouth(solids: Solids): void {
  const pen = solids.on(facing(0, NAVE.south, 0, 1)); // x is u
  const top = churchRoofAt(NAVE.south);
  pen.panel(WHITE, box(TOWER.east, NAVE.east, BASE, top - THICK), 0);
  pen.panel(BAND, box(TOWER.east, NAVE.east, BASE, BAND_TOP), 0.03);
  pen.block(WHITE, box(TOWER.east, NAVE.east, top - 0.62, top - 0.4), 0, 0.14);
  pen.block(WHITE, box(TOWER.east, NAVE.east, top - 0.4, top - 0.22), 0, 0.26);

  const door = 8.3;
  const hole = box(door - 0.55, door + 0.55, BASE, 2.45);
  pen.block(STONE, box(door - 0.78, door + 0.78, BASE, 2.68), 0, 0.1, { holes: [hole] });
  pen.panel(STONE, hole, 0.01);
  pen.panel(WOOD, box(door - 0.55, door + 0.55, 0, 2.45), 0.05);
  wings(pen, door, 0.55, 0, 2.45, [[0.15, 0.95], [1.1, 2.3]]);
  for (const x of [10.75, 17.3]) {
    window(pen, x, 3.2, 4.6, { width: 0.85, frame: 0.18, columns: 3, rows: 4 });
  }
  // The round ends of the lowest row of tiles.
  const edge = solids.on(facing(0, NAVE.south + EAVE, 0, 1));
  const y = churchRoofAt(NAVE.south + EAVE);
  const tiles = Math.round((NAVE.east - TOWER.east) / 0.25);
  for (let i = 0; i < tiles; i++) {
    const x = TOWER.east + ((NAVE.east - TOWER.east) * (i + 0.5)) / tiles;
    edge.block(TILES, arch(x - 0.09, x + 0.09, y - 0.07, y + 0.06, 4), -0.3, 0.05);
  }
  stones(pen, "nave south", NAVE.east - 0.95, NAVE.east, top - 0.62);
}

function drawEast(solids: Solids): void {
  // Behind the nave, then the side and the end of the part with the altar.
  const behindNave = solids.on(facing(NAVE.east, 0, 1, 0)); // x is -v
  behindNave.panel(WHITE, [
    [-NAVE.south, BASE], [-CHANCEL.south, BASE], [-CHANCEL.south, churchRoofAt(CHANCEL.south)],
    [-10.6, churchRoofAt(10.6)], [-NAVE.south, churchRoofAt(NAVE.south)],
  ], 0);
  stones(behindNave, "nave east", -NAVE.south, -NAVE.south + 0.8, churchRoofAt(NAVE.south) - 0.1);

  const side = solids.on(facing(0, CHANCEL.south, 0, 1)); // x is u
  const sideTop = churchRoofAt(CHANCEL.south) - THICK;
  side.panel(WHITE, box(NAVE.east, CHANCEL.east, BASE, sideTop), 0);
  quoins(side, CHANCEL.east, -1, sideTop - 0.3);

  const end = solids.on(facing(CHANCEL.east, 0, 1, 0)); // x is -v
  const line = ROOF.filter(([v]) => v < CHANCEL.south).map(([v, y]): Spot => [-v, y]);
  end.panel(WHITE, [
    [-CHANCEL.south, BASE], [-ANNEX.north, BASE], ...line, [-CHANCEL.south, sideTop],
  ], 0);
  quoins(end, -CHANCEL.south, 1, sideTop - 0.3);
  const small = -6.5;
  end.block(STONE, arch(small - 0.5, small + 0.5, 4.5, 6), 0, 0.08);
  end.panel(GLASS, arch(small - 0.34, small + 0.34, 4.66, 5.84), 0.11);
  end.panel(BARS, box(small - 0.02, small + 0.02, 4.66, 5.8), 0.13);
  end.panel(BARS, box(small - 0.34, small + 0.34, 5.3, 5.34), 0.13);
  end.block(STONE, box(-0.65, -0.15, 4.0, 4.5), 0, 0.06);
  end.panel(IRON, box(-0.53, -0.27, 4.12, 4.38), 0.09);
}

/** Plain: nobody has photographed this side. */
function drawNorth(solids: Solids): void {
  const west = solids.on(facing(AISLE.west, 0, WEST, 0));
  west.panel(WHITE, [
    [AISLE.north, BASE], [FRONT.from, BASE], [FRONT.from, churchRoofAt(FRONT.from)], [AISLE.north, churchRoofAt(AISLE.north)],
  ], 0);
  const behindFront = solids.on(facing(0, FRONT.from, 0, -1)); // x is -u
  behindFront.panel(WHITE, box(-AISLE.west, -FRONT.u - FRONT.thick, BASE, churchRoofAt(FRONT.from)), 0);
  const aisle = solids.on(facing(0, AISLE.north, 0, -1));
  aisle.panel(WHITE, box(-ANNEX.west, -AISLE.west, BASE, churchRoofAt(AISLE.north)), 0);
  const annexWest = solids.on(facing(ANNEX.west, 0, WEST, 0));
  annexWest.panel(WHITE, [
    [ANNEX.north, BASE], [AISLE.north, BASE], [AISLE.north, churchRoofAt(AISLE.north)], [ANNEX.north, churchRoofAt(ANNEX.north)],
  ], 0);
  const annex = solids.on(facing(0, ANNEX.north, 0, -1));
  annex.panel(WHITE, box(-CHANCEL.east, -ANNEX.west, BASE, churchRoofAt(ANNEX.north)), 0);
}

function drawRoof(solids: Solids): void {
  const inFront = FRONT.u + FRONT.thick;
  const end = CHANCEL.east + 0.12;
  /** From v to v, and from u to u. */
  const strips = [
    [NAVE.south + EAVE, 10.6, TOWER.east, NAVE.east + 0.12],
    [10.6, CHANCEL.south, inFront, NAVE.east + 0.12],
    [CHANCEL.south, RIDGE, inFront, end],
    [CHANCEL.south + 0.2, CHANCEL.south, NAVE.east + 0.12, end],
    [FRONT.from, 3.4, inFront, end],
    [3.4, RIDGE, inFront, end],
    [AISLE.north - EAVE, FRONT.from, AISLE.west - 0.15, ANNEX.west],
    [AISLE.north, FRONT.from, ANNEX.west, end],
    [ANNEX.north - EAVE, AISLE.north, ANNEX.west - 0.12, end],
  ] as const;
  const lower = ([u, y, v]: readonly [number, number, number]) => [u, y - THICK, v] as const;
  for (const [low, high, u0, u1] of strips) {
    // Seen from outside, the lower left corner comes first.
    const [left, right] = low > high ? [u0, u1] : [u1, u0];
    const corner = (u: number, v: number) => [u, churchRoofAt(v), v] as const;
    const corners = [corner(left, low), corner(right, low), corner(right, high), corner(left, high)] as const;
    solids.tiled(TILES, ...corners);
    const [a, b, c, d] = corners;
    solids.quad(WHITE, lower(d), lower(c), lower(b), lower(a));
    const EDGE = 0x8f5038;
    for (const [p, q] of [[a, b], [b, c], [d, a]] as const) solids.quad(EDGE, lower(p), lower(q), q, p);
  }
  const ridge = solids.on(facing(0, RIDGE + 0.13, 0, 1));
  const y = churchRoofAt(RIDGE);
  ridge.block(TILES, box(inFront, end, y - 0.12, y + 0.07), -0.26, 0, { hasBack: true });
}

/** A column of stones, each of a slightly different colour. */
function stones(pen: Pen, name: string, x0: number, x1: number, top: number, bottom = BASE): void {
  const random = createRandom(name);
  const count = Math.round((top - bottom) / 0.46);
  const height = (top - bottom) / count;
  for (let i = 0; i < count; i++) {
    pen.block(shade(random()), box(x0, x1, bottom + i * height, bottom + (i + 1) * height), 0, 0.07);
  }
}

/** Long and short stones in turn, from a corner at x to one side. */
function quoins(pen: Pen, x: number, side: 1 | -1, top: number): void {
  const random = createRandom(`quoins ${side}`);
  for (let y = 0.1, i = 0; y + 0.44 < top; y += 0.46, i++) {
    const inner = x + side * (i % 2 === 0 ? 0.75 : 0.42);
    pen.block(shade(random()), box(Math.min(x, inner), Math.max(x, inner), y, y + 0.44), 0, 0.05);
  }
}

/** The colour of a stone, from darker and greyer to lighter and warmer. */
function shade(t: number): number {
  const mix = (a: number, b: number): number => Math.round(a + (b - a) * t);
  return (mix(0x98, 0xbd) << 16) | (mix(0x91, 0xb1) << 8) | mix(0x84, 0x9a);
}

interface Panes {
  readonly width: number;
  /** How wide the stone around it is. */
  readonly frame: number;
  /** One by one means a dark hole without glass. */
  readonly columns: number;
  readonly rows: number;
}

/** Glass behind white bars, in a frame of stone. */
function window(pen: Pen, x: number, y0: number, y1: number, { width, frame, columns, rows }: Panes): void {
  const half = width / 2;
  const hole = box(x - half, x + half, y0, y1);
  pen.block(STONE, box(x - half - frame, x + half + frame, y0 - frame, y1 + frame), 0, 0.08, { holes: [hole] });
  pen.panel(rows > 1 ? GLASS : IRON, hole, 0.02);
  if (rows === 1) return;
  const EDGE = 0.05;
  pen.panel(BARS, hole, 0.05, [box(x - half + EDGE, x + half - EDGE, y0 + EDGE, y1 - EDGE)]);
  for (let i = 1; i < columns; i++) {
    const at = x - half + (i / columns) * width;
    pen.panel(BARS, box(at - 0.015, at + 0.015, y0, y1), 0.05);
  }
  for (let i = 1; i < rows; i++) {
    const at = y0 + (i / rows) * (y1 - y0);
    pen.panel(BARS, box(x - half, x + half, at - 0.015, at + 0.015), 0.06);
  }
}

function mainDoor(pen: Pen, x: number): void {
  const [half, top] = [0.88, 3.1];
  pen.block(STONE, box(x - half - 0.24, x - half, BASE, top), 0, 0.1);
  pen.block(STONE, box(x + half, x + half + 0.24, BASE, top), 0, 0.1);
  pen.block(STONE, box(x - half - 0.24, x + half + 0.24, top, top + 0.24), 0, 0.1);
  pen.block(MOULDING, box(x - half - 0.3, x + half + 0.3, top + 0.24, top + 0.32), 0, 0.18);
  pen.panel(STONE, box(x - half, x + half, BASE, 0), 0.04);
  pen.panel(WOOD, box(x - half, x + half, 0, top), 0.04);
  wings(pen, x, half, 0, top, [[0.15, 1], [1.15, 2.35], [2.47, 2.97]]);
}

/** The two halves of a wooden door, with sunken fields. */
function wings(pen: Pen, x: number, half: number, y0: number, y1: number, fields: readonly Spot[]): void {
  const out = 0.04;
  pen.panel(DARK_WOOD, box(x - 0.012, x + 0.012, y0, y1), out + 0.03);
  for (const side of [-1, 1]) {
    const middle = x + (side * half) / 2;
    for (const [low, high] of fields) {
      const wide = half / 2 - 0.1;
      pen.panel(DARK_WOOD, box(middle - wide, middle + wide, low, high), out + 0.03);
      pen.panel(WOOD, box(middle - wide + 0.035, middle + wide - 0.035, low + 0.035, high - 0.035), out + 0.05);
    }
  }
}

/** It hangs from a red beam. `isAcross`: the beam goes from north to south. */
function bell(solids: Solids, u: number, v: number, isAcross: boolean): void {
  solids.turned(BELL, u, v, [[0.43, 9.2], [0.36, 9.34], [0.27, 9.6], [0.23, 9.9], [0.08, 10]], 10);
  const beam = solids.on(isAcross ? facing(u - 0.12, v, WEST, 0) : facing(u, v + 0.12, 0, 1));
  beam.block(YOKE, [[-0.5, 10], [0.5, 10], [0.42, 10.3], [0.2, 10.62], [-0.2, 10.62], [-0.42, 10.3]], -0.24, 0, { hasBack: true });
}

/** A square foot with a rounded, pointed stone on it. */
function pointedStone(solids: Solids, u: number, v: number, y: number, size: number): void {
  const at = (radius: number, up: number) => [radius * size, y + up * size] as const;
  solids.turned(STONE, u, v, [at(0.36, 0), at(0.36, 0.28), at(0.2, 0.34), at(0.2, 0.42)], 4);
  solids.turned(STONE, u, v, [at(0.16, 0.42), at(0.27, 0.62), at(0.2, 0.84), at(0, 1.02)], 8);
}

function oval(x: number, y: number, halfWidth: number, halfHeight: number, steps = 14): Spot[] {
  return Array.from({ length: steps }, (_, i): Spot => {
    const angle = (i / steps) * 2 * Math.PI;
    return [x + halfWidth * Math.cos(angle), y + halfHeight * Math.sin(angle)];
  });
}

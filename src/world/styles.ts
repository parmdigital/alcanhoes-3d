import type { Point } from "../contracts/world";

/**
 * How houses may look. The colours and shapes are those that are common on Rua Paulino da Cunha e
 * Silva, seen in photos on Mapillary (see CREDITS.md). Which house gets which is invented: no house
 * here is a copy of a real one. To correct the look of the village, change this file.
 */

/** Each colour, and how common it is compared to the others in the list. */
const WALLS = {
  white: [0xf1eee6, 4],
  limewash: [0xe4dfd2, 3],
  cream: [0xeadcae, 2],
  ochre: [0xdfb04e, 1],
  green: [0xb4bea0, 1],
  pink: [0xd6aa9c, 1],
  grey: [0xaab2b5, 1],
} as const;

/** The painted band along the ground, and often also the edges of doors and windows. */
const TRIMS = {
  ochre: [0xd09a3a, 3],
  blue: [0x2f5fa6, 2],
  stone: [0xa39c8d, 3],
  grey: [0x85888a, 1],
} as const;
const LIGHT_STONE = 0xd9d3c4;

/** What doors, gates and shutters are painted with. */
const WOODS = {
  green: [0x24483a, 3],
  brown: [0x593b2a, 3],
  white: [0xe9e9e4, 2],
  iron: [0x4b5254, 1],
} as const;

/** Clay tiles, from new to old. */
const TILES = {
  orange: [0xc97a50, 2],
  clay: [0xb9694a, 4],
  red: [0xa65a42, 2],
  faded: [0xb98a6c, 2],
  old: [0x94695a, 1],
} as const;

const WINDOWS = { glass: [0, 3], shutters: [0, 3], blind: [0, 2] } as const;

/**
 * The data says how high and how wide a tree is, but not what it is. So these shapes and colours are
 * invented: low trees look a little like olive trees. `pointed`: how much narrower the top is.
 */
export const TREES = {
  low: { leaves: 0x8b9a6e, pointed: 0 },
  middle: { leaves: 0x6c8a4b, pointed: 0.25 },
  high: { leaves: 0x4b6a3f, pointed: 0.5 },
} as const;
export type TreeKind = keyof typeof TREES;
export const TRUNK_COLOR = 0x6d5a47;

export function treeKind(height: number): TreeKind {
  return height < 5 ? "low" : height < 9 ? "middle" : "high";
}

type Choices = Readonly<Record<string, readonly [value: number, share: number]>>;

export interface Style {
  readonly wall: number;
  readonly trim: number;
  /** Around doors and windows. */
  readonly frame: number;
  readonly wood: number;
  readonly windows: keyof typeof WINDOWS;
  /** How far the painted band reaches above the ground, in metres. */
  readonly bandHeight: number;
  /** About how far the middles of two windows are apart, in metres. */
  readonly pitch: number;
  readonly windowHeight: number;
  /** These like a gate for a car or a cart if there is room. */
  readonly wantsGate: boolean;
  /** These like balconies upstairs. */
  readonly wantsBalcony: boolean;
}

/**
 * A style for each house, always the same for the same id. Two neighbours differ in at least two of
 * the things that are seen first: the wall, the trim, the wood and the kind of window.
 */
export function chooseStyles(
  ids: readonly string[],
  neighbours: (index: number) => readonly number[],
): Style[] {
  const styles: Style[] = [];
  ids.forEach((id, index) => {
    const random = createRandom(id);
    const others = neighbours(index).flatMap((i) => styles[i] ?? []);
    let best = createStyle(random);
    for (let n = 0; n < 50 && closest(best, others) < 2; n++) {
      const other = createStyle(random);
      if (closest(other, others) > closest(best, others)) best = other;
    }
    styles.push(best);
  });
  return styles;
}

/** In how many of the things that are seen first two houses differ. */
export function differences(a: Style, b: Style): number {
  return (["wall", "trim", "wood", "windows"] as const).filter((key) => a[key] !== b[key]).length;
}

function closest(style: Style, others: readonly Style[]): number {
  return Math.min(...others.map((other) => differences(style, other)));
}

/** Neighbours may have the same tiles, as in a real street. */
export function chooseTiles(id: string): number {
  return TILES[pick(TILES, createRandom(`${id} tiles`))][0];
}

export interface WallPaint {
  readonly wall: number;
  /** Most garden walls have no painted band. */
  readonly band: number | undefined;
}

/** Garden walls are whitewashed. Which one has a band is invented, as for the houses. */
export function chooseWallPaint(id: string): WallPaint {
  const random = createRandom(`${id} paint`);
  const wall = WALLS[random() < 0.6 ? "white" : "limewash"][0];
  const band = random();
  return { wall, band: band < 0.25 ? TRIMS.blue[0] : band < 0.5 ? TRIMS.ochre[0] : undefined };
}

function createStyle(random: () => number): Style {
  const trim = TRIMS[pick(TRIMS, random)][0];
  return {
    wall: WALLS[pick(WALLS, random)][0],
    trim,
    frame: random() < 0.4 ? trim : LIGHT_STONE,
    wood: WOODS[pick(WOODS, random)][0],
    windows: pick(WINDOWS, random),
    bandHeight: 0.45 + 0.4 * random(),
    pitch: 2.3 + 0.9 * random(),
    windowHeight: 1.15 + 0.3 * random(),
    wantsGate: random() < 0.45,
    wantsBalcony: random() < 0.4,
  };
}

function pick<T extends Choices>(choices: T, random: () => number): keyof T {
  const keys = Object.keys(choices);
  const total = keys.reduce((sum, key) => sum + choices[key]![1], 0);
  let left = random() * total;
  return keys.find((key) => (left -= choices[key]![1]) < 0) ?? keys[0]!;
}

/** Numbers from 0 to 1 that look random, but are always the same for the same text. */
export function createRandom(text: string): () => number {
  let state = 2166136261;
  for (const letter of text) state = Math.imul(state ^ letter.codePointAt(0)!, 16777619);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Well-known places, which must not look like a house. They stay plain until A4.1 and A4.2. The
 * points are in the middle of the church and of the market on OpenStreetMap.
 */
export const LANDMARK_BUILDINGS: readonly Point[] = [
  { x: -17.9, z: -9.6 },
  { x: -209.9, z: -216.7 },
];

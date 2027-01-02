import * as THREE from "three";
import type { Point } from "../contracts/world";
import { createRoofSurfaces } from "./tiles";

/** A place in the landmark's own metres: u along it, v to the right of that, and y above its floor. */
export type Local = readonly [u: number, y: number, v: number];

/** Where a landmark stands. Its own axes make small numbers of its measures. */
export interface Frame {
  readonly origin: Point;
  /** The direction of u, one metre long. Seen from above, v is a quarter turn to the right of it. */
  readonly along: Point;
  /** The altitude of its floor. */
  readonly floor: number;
}

export function toWorld({ origin, along }: Omit<Frame, "floor">, u: number, v: number): Point {
  return { x: origin.x + u * along.x - v * along.z, z: origin.z + u * along.z + v * along.x };
}

/**
 * An upright wall to draw on. `x` goes to the right for who stands in front of it, and `out` comes
 * towards them.
 */
export interface Face {
  /** Where x is 0. */
  readonly u: number;
  readonly v: number;
  /** One metre out of the wall, along one of the axes. */
  readonly out: readonly [u: number, v: number];
}

/** From the left to the right, and how high. */
export type Spot = readonly [x: number, y: number];

export interface Pen {
  /** Flat, with its corners against the clock as seen from the front. */
  panel(color: number, corners: readonly Spot[], out: number, holes?: readonly (readonly Spot[])[]): void;
  /** A panel with sides, from `back` to `out`. Open behind, where nobody sees it, unless `hasBack`. */
  block(color: number, corners: readonly Spot[], back: number, out: number, more?: BlockOptions): void;
}

export interface BlockOptions {
  readonly hasBack?: boolean;
  /** Also against the clock. */
  readonly holes?: readonly (readonly Spot[])[];
}

export interface Solids {
  /** Four corners against the clock, as seen from the side that is drawn. */
  quad(color: number, a: Local, b: Local, c: Local, d: Local): void;
  /** The same with roof tiles. a and b are the lower corners, and c and d the upper ones. */
  tiled(color: number, a: Local, b: Local, c: Local, d: Local): void;
  /** Goes up in rings of `sides` corners around one place, such as a bell or a pointed stone. */
  turned(color: number, u: number, v: number, rings: readonly (readonly [radius: number, y: number])[], sides: number): void;
  on(face: Face): Pen;
  toMesh(name: string): THREE.Mesh;
}

/** Collects the parts of one landmark in one mesh, which costs two draw calls. */
export function createSolids(frame: Frame): Solids {
  const surfaces = createRoofSurfaces();
  const at = ([u, y, v]: Local): [number, number, number] => {
    const { x, z } = toWorld(frame, u, v);
    return [x, frame.floor + y, z];
  };
  const triangle = (color: number, a: Local, b: Local, c: Local): void =>
    surfaces.plain(new THREE.Color(color), at(a), at(b), at(c));
  const quad: Solids["quad"] = (color, a, b, c, d) => {
    triangle(color, a, b, c);
    triangle(color, a, c, d);
  };

  function on({ u, v, out: [outU, outV] }: Face): Pen {
    const place = ([x, y]: Spot, out: number): Local => [u + x * outV + out * outU, y, v - x * outU + out * outV];
    const panel: Pen["panel"] = (color, corners, out, holes = []) => {
      const [shape, ...cut] = [corners, ...holes].map((line) => line.map(([x, y]) => new THREE.Vector2(x, y)));
      const all = [...shape!, ...cut.flat()];
      for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(shape!, cut)) {
        const [a, b, c] = [all[i!]!, all[j!]!, all[k!]!];
        // The order decides which side is drawn, and the library does not promise one.
        const isAgainstClock = (b.x - a.x) * (c.y - a.y) > (b.y - a.y) * (c.x - a.x);
        const [p, q, r] = isAgainstClock ? [a, b, c] : [a, c, b];
        triangle(color, place([p!.x, p!.y], out), place([q!.x, q!.y], out), place([r!.x, r!.y], out));
      }
    };
    const block: Pen["block"] = (color, corners, back, out, { hasBack = false, holes = [] } = {}) => {
      panel(color, corners, out, holes);
      // Around a hole, the sides look inwards.
      for (const line of [corners, ...holes.map((hole) => [...hole].reverse())]) {
        line.forEach((a, i) => {
          const b = line[(i + 1) % line.length]!;
          quad(color, place(a, back), place(b, back), place(b, out), place(a, out));
        });
      }
      if (!hasBack) return;
      const mirrored = (line: readonly Spot[]): Spot[] => line.map(([x, y]): Spot => [-x, y]).reverse();
      on({ u, v, out: [-outU, -outV] }).panel(color, mirrored(corners), -back, holes.map(mirrored));
    };
    return { panel, block };
  }

  return {
    quad,
    on,
    tiled(color, a, b, c, d) {
      // How far the roof goes down for each metre, as in buildings.json.
      const [low, high] = [at(a), at(d)];
      const [x, z] = [low[0] - high[0], low[2] - high[2]];
      const steep = (high[1] - low[1]) / (x * x + z * z);
      const roof = { kind: "single", altitude: high[1], at: [high[0], high[2]], fall: [x * steep, z * steep] } as const;
      surfaces.tiled(new THREE.Color(color), roof, at(a), at(b), at(c), at(a), at(c), at(d));
    },
    turned(color, u, v, rings, sides) {
      const corner = ([radius, y]: readonly [number, number], i: number): Local => {
        // Four sides stand along the axes, like a square stone.
        const angle = ((i + 0.5) / sides) * 2 * Math.PI;
        return [u + radius * Math.sin(angle), y, v + radius * Math.cos(angle)];
      };
      rings.slice(1).forEach((upper, n) => {
        const lower = rings[n]!;
        for (let i = 0; i < sides; i++) quad(color, corner(lower, i), corner(lower, i + 1), corner(upper, i + 1), corner(upper, i));
      });
    },
    toMesh: (name) => surfaces.toMesh(name),
  };
}

/** The four corners of a rectangle, against the clock. */
export function box(x0: number, x1: number, y0: number, y1: number): Spot[] {
  return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
}

/** An opening with a round top. `y1` is the highest point. */
export function arch(x0: number, x1: number, y0: number, y1: number, steps = 10): Spot[] {
  const [middle, radius] = [(x0 + x1) / 2, (x1 - x0) / 2];
  const round = Array.from({ length: steps + 1 }, (_, i): Spot => {
    const angle = (i / steps) * Math.PI;
    return [middle + radius * Math.cos(angle), y1 - radius + radius * Math.sin(angle)];
  });
  return [[x0, y0], [x1, y0], ...round];
}

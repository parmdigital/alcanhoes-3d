import * as THREE from "three";
import { FRAME, type Opening } from "./openings";
import type { Style } from "./styles";
import { placeOn } from "./walls";

const SQUARE_METRES = 125;

const GLASS = 0x3a4750;
const BLIND = 0xc9c0ac;
const STEP = 0xb5afa2;
const IRON = 0x2c3133;

/** How far things stick out of the wall, in metres. Less would flicker when seen from far away. */
const PANE = 0.03;
const LINE = 0.045;
const FRAME_OUT = 0.08;
const BALCONY_OUT = 0.35;

interface House {
  readonly openings: readonly Opening[];
  readonly style: Style;
}

/** One mesh for each square of the village, so that squares behind the camera cost nothing. */
export function drawFacades(houses: readonly House[]): THREE.Mesh[] {
  const squares = new Map<string, House[]>();
  for (const house of houses) {
    const corner = house.openings[0]?.wall.start;
    if (!corner) continue;
    const key = `${Math.floor(corner.x / SQUARE_METRES)},${Math.floor(corner.z / SQUARE_METRES)}`;
    squares.set(key, [...(squares.get(key) ?? []), house]);
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  return [...squares.values()].map((square) => drawSquare(square, material));
}

function drawSquare(houses: readonly House[], material: THREE.Material): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];

  for (const { openings, style } of houses) {
    for (const opening of openings) {
      const { wall, along, width, bottom, top } = opening;
      const color = new THREE.Color();
      const point = (x: number, y: number, out: number): readonly number[] => {
        const p = placeOn(wall, along + x, out);
        return [p.x, y, p.z];
      };
      /** Four corners, in the order up, sideways, down as seen from the drawn side. */
      const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[]): void => {
        for (const p of [a, b, c, a, c, d]) {
          positions.push(...(p as [number, number, number]));
          colors.push(color.r, color.g, color.b);
        }
      };
      /** Flat, in front of the wall. `x` is measured from the middle of the opening. */
      const panel = (hex: number, x0: number, x1: number, y0: number, y1: number, out: number): void => {
        color.setHex(hex);
        quad(point(x0, y0, out), point(x0, y1, out), point(x1, y1, out), point(x1, y0, out));
      };
      /** With sides, from the wall to `out`. */
      const block = (hex: number, x0: number, x1: number, y0: number, y1: number, out: number): void => {
        panel(hex, x0, x1, y0, y1, out);
        quad(point(x0, y1, out), point(x0, y1, 0), point(x1, y1, 0), point(x1, y1, out));
        quad(point(x0, y0, 0), point(x0, y0, out), point(x1, y0, out), point(x1, y0, 0));
        quad(point(x0, y0, 0), point(x0, y1, 0), point(x0, y1, out), point(x0, y0, out));
        quad(point(x1, y0, out), point(x1, y1, out), point(x1, y1, 0), point(x1, y0, 0));
      };

      const half = width / 2;
      const isGround = opening.kind === "door" || opening.kind === "gate";
      if (!opening.onStreet) {
        // Seen from far away or not at all: two flat shapes are enough.
        panel(style.frame, -half - FRAME, half + FRAME, isGround ? bottom : bottom - FRAME, top + FRAME, PANE);
        panel(isGround ? style.wood : GLASS, -half, half, bottom, top, LINE + 0.01);
        if (isGround) panel(STEP, -half - FRAME, half + FRAME, opening.ground - 0.15, bottom, PANE);
        continue;
      }

      block(style.frame, -half - FRAME, -half, bottom, top, FRAME_OUT);
      block(style.frame, half, half + FRAME, bottom, top, FRAME_OUT);
      block(style.frame, -half - FRAME, half + FRAME, top, top + FRAME, FRAME_OUT);

      const line = (hex: number, x0: number, x1: number, y0: number, y1: number): void =>
        panel(hex, x0, x1, y0, y1, LINE);
      const dark = new THREE.Color(style.wood).multiplyScalar(0.55).getHex();

      if (isGround) {
        panel(style.wood, -half, half, bottom, top, PANE);
        // On a slope, the step fills the gap down to the ground.
        block(STEP, -half - FRAME, half + FRAME, opening.ground - 0.15, bottom, FRAME_OUT);
        line(dark, -0.015, 0.015, bottom, top);
        if (opening.kind === "gate") {
          for (let x = -half + 0.25; x < half - 0.1; x += 0.25) line(dark, x - 0.01, x + 0.01, bottom, top);
        } else if (style.windows === "glass") {
          // A door with two panes of glass.
          const middle = bottom + 0.45 * (top - bottom);
          line(GLASS, -half + 0.1, -0.06, middle, top - 0.12);
          line(GLASS, 0.06, half - 0.1, middle, top - 0.12);
        } else {
          line(dark, -half + 0.1, half - 0.1, bottom + 0.9, bottom + 0.94);
        }
        continue;
      }

      block(style.frame, -half - FRAME, half + FRAME, bottom - FRAME, bottom, FRAME_OUT + 0.04);
      if (style.windows === "shutters") {
        panel(style.wood, -half, half, bottom, top, PANE);
        line(dark, -0.02, 0.02, bottom, top);
        for (let y = bottom + 0.15; y < top - 0.05; y += 0.15) {
          line(dark, -half + 0.07, -0.07, y, y + 0.025);
          line(dark, 0.07, half - 0.07, y, y + 0.025);
        }
      } else {
        panel(GLASS, -half, half, bottom, top, PANE);
        line(style.wood, -0.03, 0.03, bottom, top);
        // A blind that is half down, or the bar between the lower and the upper panes.
        const middle = bottom + 0.62 * (top - bottom);
        if (style.windows === "blind") panel(BLIND, -half, half, bottom + 0.35 * (top - bottom), top, LINE + 0.01);
        else line(style.wood, -half, half, middle - 0.025, middle + 0.025);
      }

      if (opening.kind === "balcony") {
        const side = half + 0.2;
        block(STEP, -side, side, bottom - 0.12, bottom, BALCONY_OUT + 0.05);
        panel(IRON, -side, side, bottom + 0.88, bottom + 0.93, BALCONY_OUT);
        for (let n = 0; n <= 10; n++) {
          const x = -side + 0.01 + (n / 10) * (2 * side - 0.02);
          panel(IRON, x - 0.01, x + 0.01, bottom, bottom + 0.88, BALCONY_OUT);
        }
      }
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "facades";
  return mesh;
}

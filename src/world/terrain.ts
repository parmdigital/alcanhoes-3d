import * as THREE from "three";
import type { Point } from "../contracts/world";
import { createHeightAt, type HeightGrid } from "./height-grid";
import { TERRAIN } from "./map-file";

/** How far the ground goes on past the area, so that the player does not see where the world ends. */
const BEYOND = 3000;

export interface Terrain {
  readonly grid: HeightGrid;
  heightAt(x: number, z: number): number;
}

/** Reads terrain.bin. The format is described in map-file.ts. */
export function readTerrain(file: ArrayBuffer): Terrain {
  const count = TERRAIN.columns * TERRAIN.rows;
  if (file.byteLength !== count * 2) throw new Error("terrain.bin is damaged or is not the right file");
  const view = new DataView(file);
  const heights = Float32Array.from({ length: count }, (_, i) => view.getUint16(i * 2, true) / 100);
  return createTerrain({ ...TERRAIN, heights });
}

export function createTerrain(grid: HeightGrid): Terrain {
  return { grid, heightAt: createHeightAt(grid) };
}

/** The ground. Past the area it goes straight on, which is not how the real land is. */
export function drawGround({ grid, heightAt }: Terrain): THREE.Mesh {
  const { columns, rows, spacing } = grid;
  // One more line of points on each side, far away. Inside, the triangles are those of heightAt.
  const geometry = new THREE.PlaneGeometry(1, 1, columns + 1, rows + 1);
  const position = geometry.getAttribute("position");
  const place = (start: number, index: number, count: number): number => {
    if (index === 0) return start - BEYOND;
    if (index === count + 1) return start + (count - 1) * spacing + BEYOND;
    return start + (index - 1) * spacing;
  };
  for (let i = 0; i < position.count; i++) {
    const x = place(grid.x, i % (columns + 2), columns);
    const z = place(grid.z, Math.floor(i / (columns + 2)), rows);
    position.setXYZ(i, x, heightAt(x, z), z);
  }
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0x8a9a5b }));
  mesh.name = "ground";
  return mesh;
}

/**
 * Cuts a flat shape without dents along the triangles of the ground. Each piece then lies on one
 * triangle, so that it follows the ground exactly and never sinks into it.
 */
export function cutAlongGround(shape: readonly Point[], { grid }: Terrain): Point[][] {
  const { x, z, spacing } = grid;
  const cells = (values: number[], start: number): [number, number] => [
    Math.floor((Math.min(...values) - start) / spacing),
    Math.floor((Math.max(...values) - start) / spacing),
  ];
  const [west, east] = cells(shape.map((p) => p.x), x);
  const [north, south] = cells(shape.map((p) => p.z), z);

  const pieces: Point[][] = [];
  for (let column = west; column <= east; column++) {
    const left = x + column * spacing;
    const strip = keep(keep(shape, (p) => p.x - left), (p) => left + spacing - p.x);
    for (let row = north; row <= south; row++) {
      const top = z + row * spacing;
      const square = keep(keep(strip, (p) => p.z - top), (p) => top + spacing - p.z);
      // The line from the south-west to the north-east corner, as in height-grid.ts.
      const side = (p: Point): number => p.x - left + (p.z - top) - spacing;
      pieces.push(keep(square, (p) => -side(p)), keep(square, side));
    }
  }
  return pieces.filter((piece) => piece.length >= 3);
}

/** The part of a shape where `inside` is not negative. `inside` must be a straight slope. */
function keep(shape: readonly Point[], inside: (p: Point) => number): Point[] {
  return shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length]!;
    const atA = inside(a);
    const atB = inside(b);
    const kept = atA >= 0 ? [a] : [];
    if (atA * atB < 0) {
      const t = atA / (atA - atB);
      kept.push({ x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) });
    }
    return kept;
  });
}

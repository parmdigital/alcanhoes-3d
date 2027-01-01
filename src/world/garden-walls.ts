import * as THREE from "three";
import type { Collider, Point } from "../contracts/world";
import { FOUNDATION, groundAlong } from "./ground-along";
import { WALL_THICKNESS, type WallData } from "./map-file";
import { chooseWallPaint, type WallPaint } from "./styles";
import type { Terrain } from "./terrain";
import { facingOut } from "./walls";

/** Short pieces, so that on a slope no piece is much higher at one end than what is drawn. */
const PIECE_METRES = 2;
/** The top of a wall does not follow bumps in the ground that are shorter than about this. */
const SMOOTH_METRES = 10;
const BAND = 0.45;
/** Lower walls have no band. */
const LOWEST_WITH_BAND = 1.1;

/** A part of a garden wall. */
export interface Piece {
  readonly collider: Collider;
  /** The corners in the order that makes the sides face outwards, with the smoothed ground at each of them. */
  readonly corners: readonly (Point & { readonly ground: number })[];
  readonly height: number;
  readonly paint: WallPaint;
}

export function toPieces({ id, start, end, height }: WallData, terrain: Pick<Terrain, "heightAt">): Piece[] {
  const [x, z] = [end[0] - start[0], end[1] - start[1]];
  const length = Math.hypot(x, z);
  const side = { x: ((z / length) * WALL_THICKNESS) / 2, z: ((-x / length) * WALL_THICKNESS) / 2 };
  const count = Math.ceil(length / PIECE_METRES);
  const paint = chooseWallPaint(id);
  const smooth = smoothGround((along) => terrain.heightAt(start[0] + (x * along) / length, start[1] + (z * along) / length), length);

  return Array.from({ length: count }, (_, i): Piece => {
    const at = (t: number): Point => ({ x: start[0] + x * t, z: start[1] + z * t });
    const [a, b] = [at(i / count), at((i + 1) / count)];
    const footprint = facingOut([
      { x: a.x + side.x, z: a.z + side.z },
      { x: b.x + side.x, z: b.z + side.z },
      { x: b.x - side.x, z: b.z - side.z },
      { x: a.x - side.x, z: a.z - side.z },
    ]);
    const ground = groundAlong(footprint, terrain);
    const [groundA, groundB] = [smooth((i / count) * length), smooth(((i + 1) / count) * length)];
    return {
      collider: {
        id: `${id}/${i + 1}`,
        footprint,
        bottom: Math.min(...ground) - FOUNDATION,
        top: Math.max(groundA, groundB) + height,
      },
      corners: footprint.map((p) => ({
        ...p,
        ground: Math.hypot(p.x - a.x, p.z - a.z) < WALL_THICKNESS ? groundA : groundB,
      })),
      height,
      paint,
    };
  });
}

/** At each place, the straight line that fits the ground around it best. */
function smoothGround(heightAt: (along: number) => number, length: number): (along: number) => number {
  const steps = Math.ceil(length / 0.5);
  const samples = Array.from({ length: steps + 1 }, (_, i) => {
    const along = (i / steps) * length;
    return { along, height: heightAt(along) };
  });
  return (along) => {
    const near = samples.filter((p) => Math.abs(p.along - along) <= SMOOTH_METRES / 2);
    const mean = (value: (p: (typeof samples)[number]) => number): number =>
      near.reduce((sum, p) => sum + value(p), 0) / near.length;
    const [middle, height] = [mean((p) => p.along), mean((p) => p.height)];
    const slope = mean((p) => (p.along - middle) * (p.height - height)) / mean((p) => (p.along - middle) ** 2);
    return height + slope * (along - middle);
  };
}

/** All garden walls in one mesh. */
export function drawGardenWalls(pieces: readonly Piece[]): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const quad = (hex: number, ...[a, b, c, d]: readonly (readonly number[])[]): void => {
    const { r, g, b: blue } = new THREE.Color(hex);
    for (const p of [a!, b!, c!, a!, c!, d!]) {
      positions.push(p[0]!, p[1]!, p[2]!);
      colors.push(r, g, blue);
    }
  };

  for (const { collider, corners, height, paint } of pieces) {
    type Corner = (typeof corners)[number];
    const top = (p: Corner): number[] => [p.x, p.ground + height, p.z];
    const band = (p: Corner): number[] => [p.x, p.ground + BAND, p.z];
    const bottom = (p: Corner): number[] => [p.x, collider.bottom, p.z];
    corners.forEach((a, i) => {
      const b = corners[(i + 1) % corners.length]!;
      if (paint.band !== undefined && height >= LOWEST_WITH_BAND) {
        quad(paint.band, bottom(a), band(a), band(b), bottom(b));
        quad(paint.wall, band(a), top(a), top(b), band(b));
      } else quad(paint.wall, bottom(a), top(a), top(b), bottom(b));
    });
    const [a, b, c, d] = corners;
    quad(paint.wall, top(a!), top(d!), top(c!), top(b!));
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true }));
  mesh.name = "garden-walls";
  return mesh;
}

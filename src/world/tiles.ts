import * as THREE from "three";
import type { Point } from "../contracts/world";
import type { RoofData } from "./map-file";
import { fallAt } from "./roofs";

// A clay tile, in metres. Real ones are a little smaller, but then a phone shows only noise.
const TILE_WIDTH = 0.25;
const TILE_LENGTH = 0.42;
/** The picture shows this many tiles in each direction, so that they are not all equally dark. */
const TILES = 4;
const PIXELS = 16; // for each tile

type Corner = readonly [x: number, y: number, z: number];

export interface RoofSurfaces {
  /** Three corners for each triangle, in the order that makes it face the viewer. */
  plain(color: THREE.Color, ...corners: Corner[]): void;
  /** The same, covered with the tiles of this roof. */
  tiled(color: THREE.Color, roof: RoofData, ...corners: Corner[]): void;
  toMesh(name: string): THREE.Mesh;
}

/** Collects triangles, with and without tiles, for one mesh. That costs two draw calls. */
export function createRoofSurfaces(): RoofSurfaces {
  const plain = { positions: [] as number[], colors: [] as number[], uvs: [] as number[] };
  const tiled: typeof plain = { positions: [], colors: [], uvs: [] };
  const add = (to: typeof plain, color: THREE.Color, corners: Corner[], uv: (p: Point) => number[]): void => {
    for (const [x, y, z] of corners) {
      to.positions.push(x, y, z);
      to.colors.push(color.r, color.g, color.b);
      to.uvs.push(...uv({ x, z }));
    }
  };
  return {
    plain: (color, ...corners) => add(plain, color, corners, () => [0, 0]),
    tiled: (color, roof, ...corners) => add(tiled, color, corners, (p) => tilesAt(roof, p)),
    toMesh(name) {
      const join = (key: keyof typeof plain, size: number) =>
        new THREE.Float32BufferAttribute(plain[key].concat(tiled[key]), size);
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", join("positions", 3));
      geometry.setAttribute("color", join("colors", 3));
      geometry.setAttribute("uv", join("uvs", 2));
      geometry.computeVertexNormals();
      geometry.addGroup(0, plain.positions.length / 3, 0);
      geometry.addGroup(plain.positions.length / 3, tiled.positions.length / 3, 1);
      const mesh = new THREE.Mesh(geometry, [
        new THREE.MeshLambertMaterial({ vertexColors: true }),
        new THREE.MeshLambertMaterial({ vertexColors: true, map: drawTiles() }),
      ]);
      mesh.name = name;
      return mesh;
    },
  };
}

/** Where a place on a roof is in the picture of the tiles: across the slope, and down the slope. */
export function tilesAt(roof: RoofData, p: Point): [number, number] {
  const [east, south] = roof.fall;
  const steepness = Math.hypot(east, south);
  if (steepness === 0) return [0, 0];
  const across = (p.z * east - p.x * south) / steepness;
  const fall = fallAt(roof, p);
  const level = (roof.kind === "gable" ? Math.abs(fall) : fall) / steepness;
  const down = level * Math.hypot(1, steepness);
  return [across / (TILES * TILE_WIDTH), down / (TILES * TILE_LENGTH)];
}

/** Round tiles in rows, made here instead of loaded. It only makes the colour of the roof darker. */
function drawTiles(): THREE.DataTexture {
  const size = TILES * PIXELS;
  const data = new Uint8Array(size * size * 4);
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) {
      const across = ((column % PIXELS) + 0.5) / PIXELS;
      const down = ((row % PIXELS) + 0.5) / PIXELS;
      const round = 0.55 + 0.45 * Math.sin(Math.PI * across);
      const shadow = down < 0.14 ? 0.6 : 1; // of the tile above it
      const tile = Math.floor(column / PIXELS) * 3 + Math.floor(row / PIXELS) * 7;
      const own = 0.86 + 0.14 * ((tile % 5) / 4);
      const light = Math.round(255 * round * shadow * own);
      data.set([light, light, light, 255], (row * size + column) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  // From far away the smaller pictures are used, or the roofs would flicker.
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

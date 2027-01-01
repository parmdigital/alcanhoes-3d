import { expect, test } from "vitest";
import { gameToGrid } from "../../src/contracts/origin";
import type { Point } from "../../src/contracts/world";
import { createTerrain, cutAlongGround } from "../../src/world/terrain";
import { type Raster, readGeoTiff } from "../../tools/geotiff";
import { toHeights } from "../../tools/heights";

/** Builds a small GeoTIFF as the DGT writes them: one strip per row, no compression. */
function tiff(rows: number[][], change: { tag?: [number, number]; cut?: number } = {}): Uint8Array {
  const columns = rows[0]!.length;
  const view = new DataView(new ArrayBuffer(2000));
  let free = 1000; // where the next long value goes
  const write = { 3: view.setUint16, 4: view.setUint32, 12: view.setFloat64, 2: view.setUint8 } as const;
  const size = { 2: 1, 3: 2, 4: 4, 12: 8 } as const;
  const data = 600;
  const entries: [number, 2 | 3 | 4 | 12, number[]][] = [
    [256, 3, [columns]],
    [257, 3, [rows.length]],
    [258, 3, [32]],
    [259, 3, [1]],
    [273, 4, rows.map((_, i) => data + i * columns * 4)],
    [277, 3, [1]],
    [279, 4, rows.map(() => columns * 4)],
    [339, 3, [3]],
    [33550, 12, [0.5, 0.5, 0]],
    [33922, 12, [0, 0, 0, -46000, -41000, 0]],
    [34735, 3, [1, 1, 0, 2, 1024, 0, 1, 1, 3072, 0, 1, 3763]],
    [42113, 2, [..."-999\0"].map((c) => c.charCodeAt(0))],
  ];
  view.setUint16(0, 0x4949, true);
  view.setUint16(2, 42, true);
  view.setUint32(4, 8, true);
  view.setUint16(8, entries.length, true);
  entries.forEach(([tag, type, original], i) => {
    const values = change.tag?.[0] === tag ? [change.tag[1]] : original;
    const entry = 10 + i * 12;
    view.setUint16(entry, tag, true);
    view.setUint16(entry + 2, type, true);
    view.setUint32(entry + 4, values.length, true);
    let at = entry + 8;
    if (size[type] * values.length > 4) {
      view.setUint32(entry + 8, free, true);
      at = free;
      free += size[type] * values.length;
    }
    values.forEach((value, n) => write[type].call(view, at + n * size[type], value, true));
  });
  rows.flat().forEach((height, i) => view.setFloat32(data + i * 4, height, true));
  return new Uint8Array(view.buffer).slice(0, change.cut);
}

test("a height file is read row by row, from its north-west corner", () => {
  const raster = readGeoTiff(tiff([[1, 2, 3], [4, -999, 6]]));
  expect(raster).toMatchObject({ west: -46000, north: -41000, pixelSize: 0.5, columns: 3, rows: 2 });
  expect([...raster.values]).toEqual([1, 2, 3, 4, NaN, 6]);
});

test.each([
  ["a web page", new TextEncoder().encode("<!doctype html>"), "not a TIFF"],
  ["a compressed file", tiff([[1]], { tag: [259, 5] }), "Compressed"],
  ["whole numbers", tiff([[1]], { tag: [339, 1] }), "32-bit decimal"],
  ["half a download", tiff([[1, 2], [3, 4]], { cut: 610 }), "Offset|not complete|bounds"],
  ["a missing row", tiff([[1, 2], [3, 4]], { tag: [257, 3] }), "Expected 6 heights, not 4"],
])("heights: %s gives an error", (_name, file, message) => {
  expect(() => readGeoTiff(file)).toThrow(new RegExp(message));
});

test("another map grid gives an error", () => {
  const file = tiff([[1]]);
  const view = new DataView(file.buffer);
  for (let i = 0; i < file.length - 1; i++) if (view.getUint16(i, true) === 3763) view.setUint16(i, 4326, true);
  expect(() => readGeoTiff(file)).toThrow("EPSG:3763");
});

/** Pixels of half a metre on a slope: 1 m higher for every 10 m east, and 1 m for every 5 m north. */
function slope(west: number, north: number, columns: number, rows: number): Raster {
  const values = Float32Array.from({ length: columns * rows }, (_, i) => {
    const easting = west + ((i % columns) + 0.5) * 0.5;
    const northing = north - (Math.floor(i / columns) + 0.5) * 0.5;
    return 50 + (easting + 45306) / 10 + (northing + 41221) / 5;
  });
  return { west, north, pixelSize: 0.5, columns, rows, values };
}

const SMALL = { x: -4, z: -4, spacing: 2, columns: 5, rows: 5 };
const corner = gameToGrid(-5, -5);
// Two sheets that meet in the middle, at z = 0.
const northSheet = slope(corner.easting, corner.northing, 20, 10);
const southSheet = slope(corner.easting, corner.northing - 5, 20, 10);

test("the grid has the right heights, also where two sheets meet", () => {
  for (const sheets of [[northSheet, southSheet], [southSheet, northSheet]]) {
    const heights = toHeights(sheets, SMALL);
    for (let row = 0; row < 5; row++) {
      for (let column = 0; column < 5; column++) {
        const x = -4 + 2 * column;
        const z = -4 + 2 * row;
        expect(heights[row * 5 + column]).toBe(Math.round((50 + x / 10 - z / 5) * 100));
      }
    }
  }
});

test("a place without data gives an error, not a hole", () => {
  expect(() => toHeights([northSheet], SMALL)).toThrow("No usable height at x -4, z 0");
  const hole = { ...southSheet, values: southSheet.values.map((v, i) => (i === 65 ? NaN : v)) };
  expect(() => toHeights([northSheet, hole], SMALL)).toThrow("No usable height");
});

const area = (shape: readonly Point[]): number =>
  shape.reduce((sum, a, i) => {
    const b = shape[(i + 1) % shape.length]!;
    return sum + (a.x * b.z - b.x * a.z) / 2;
  }, 0);

test("a shape cut along the ground keeps its area and lies flat on it", () => {
  const heights = Array.from({ length: 25 }, (_, i) => 50 + 3 * Math.sin(i * 12.9898));
  const terrain = createTerrain({ ...SMALL, heights });
  const shape = [{ x: -3.3, z: 0.4 }, { x: 0.2, z: -3.1 }, { x: 3.7, z: 1.9 }, { x: 0.1, z: 3.6 }];
  const pieces = cutAlongGround(shape, terrain);
  expect(pieces.length).toBeGreaterThan(10);
  expect(pieces.reduce((sum, piece) => sum + area(piece), 0)).toBeCloseTo(area(shape));
  for (const piece of pieces) {
    // The middle of each triangle of a piece must be on the ground, as its corners are.
    for (let i = 2; i < piece.length; i++) {
      const corners = [piece[0]!, piece[i - 1]!, piece[i]!];
      const mean = (f: (p: Point) => number): number => corners.reduce((sum, p) => sum + f(p), 0) / 3;
      const drawn = mean((p) => terrain.heightAt(p.x, p.z));
      expect(drawn).toBeCloseTo(terrain.heightAt(mean((p) => p.x), mean((p) => p.z)));
    }
  }
});

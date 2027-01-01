import { readFileSync } from "node:fs";
import * as THREE from "three";
import { expect, test } from "vitest";
import type { Collider } from "../../src/contracts/world";
import { type BuildingsFile, type RoadsFile, type TreesFile, TRUNK_PART, WALL_THICKNESS, type WallData, type WallsFile } from "../../src/world/map-file";
import { drawGardenWalls, toPieces } from "../../src/world/garden-walls";
import { drawFacades } from "../../src/world/facades";
import { planOpenings } from "../../src/world/openings";
import { distanceToSegment } from "../../src/world/roads";
import { chooseStyles, chooseWallPaint, LANDMARK_BUILDINGS } from "../../src/world/styles";
import { readTerrain } from "../../src/world/terrain";
import { squareAround } from "../../src/world/trees";
import { createVillage } from "../../src/world/village";
import { createFinder, isInside, placeOn } from "../../src/world/walls";
import { GARDEN_WALLS } from "../../tools/decisions";
import { measureHeight, moveOffRoads, reachHouses } from "../../tools/garden-walls";

const read = (name: string) => new Uint8Array(readFileSync(`public/data/${name}`));
const json = (name: string): unknown => JSON.parse(new TextDecoder().decode(read(name)));
const buildings = json("buildings.json") as BuildingsFile;
const { walls } = json("walls.json") as WallsFile;
const { trees } = json("trees.json") as TreesFile;
const terrain = readTerrain(read("terrain.bin").buffer);
const village = createVillage({
  roads: json("roads.json") as RoadsFile,
  buildings: buildings,
  walls: json("walls.json") as WallsFile,
  trees: json("trees.json") as TreesFile,
}, terrain);
const houses = village.colliders.slice(0, buildings.buildings.length);
const solid = village.colliders.filter(({ id }) => id.startsWith("w"));
const mesh = village.object.getObjectByName("garden-walls") as THREE.Mesh;

test("all walls that the human agreed to are there, close to where they were found", () => {
  expect(walls).toHaveLength(27);
  expect(new Set(walls.map(({ id }) => id)).size).toBe(27);
  walls.forEach(({ start, end, height }, i) => {
    const [x1, z1, x2, z2] = GARDEN_WALLS[i]!;
    const [a, b] = [{ x: x1, z: z1 }, { x: x2, z: z2 }];
    const middle = { x: (start[0] + end[0]) / 2, z: (start[1] + end[1]) / 2 };
    expect(distanceToSegment(middle, a, b)).toBeLessThan(0.6);
    expect(height).toBeGreaterThanOrEqual(0.8);
    expect(height).toBeLessThanOrEqual(3);
  });
});

test("no garden wall is on a street or outside the area", () => {
  for (const { id, footprint } of solid) {
    footprint.forEach((a, i) => {
      const b = footprint[(i + 1) % footprint.length]!;
      for (let t = 0; t < 1; t += 0.05) {
        const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        expect(village.surfaceAt(p.x, p.z), id).toBe("grass");
        expect(Math.max(Math.abs(p.x), Math.abs(p.z)), id).toBeLessThan(250.2);
      }
    });
  }
});

test("no door is right behind a garden wall or a tree, and no window is hidden by one", () => {
  const finder = createFinder(houses, village.roads);
  const isGardenWall = createFinder(solid, []).isBuilt;
  const besideTrunks = trees.map(([x, z, , radius]) => ({
    ...solid[0]!,
    footprint: squareAround({ x, z }, radius * TRUNK_PART + 0.35),
  }));
  const isWalled = createFinder([...solid, ...besideTrunks], []).isBuilt;
  const styles = chooseStyles(houses.map(({ id }) => id), (i) => finder.buildingsNear(i, 3));
  const planned = houses.map((collider, i) => ({
    style: styles[i]!,
    openings: planOpenings({ collider, roof: buildings.buildings[i]!.roof }, styles[i]!, {
      finder,
      isWalled,
      heightAt: village.heightAt,
    }),
  }));
  const blocked: string[] = [];
  planned.forEach(({ openings }, i) => {
    for (const o of openings) {
      const room = o.kind === "door" || o.kind === "gate" ? 2.5 : 0.6;
      for (const side of [-0.5, 0, 0.5]) {
        for (let out = 0.05; out < room; out += 0.1) {
          const p = placeOn(o.wall, o.along + side * o.width, out);
          if (finder.isRoad(p)) break;
          const isBlocked = room === 2.5 ? isWalled(p) : isGardenWall(p);
          if (isBlocked) blocked.push(`${houses[i]!.id} ${o.kind} ${out.toFixed(1)}`);
        }
      }
    }
  });
  expect(blocked).toEqual([]);

  // The village draws these same doors, except on the church and the market, which are plain.
  const isLandmark = ({ footprint }: Collider): boolean => LANDMARK_BUILDINGS.some((p) => isInside(p, footprint));
  const count = (meshes: readonly THREE.Object3D[]): number =>
    meshes.reduce((sum, m) => sum + (m as THREE.Mesh).geometry.getAttribute("position").count, 0);
  const drawn = village.object.children.filter(({ name }) => name === "facades");
  expect(count(drawn)).toBe(count(drawFacades(planned.filter((_, i) => !isLandmark(houses[i]!)))));
});

const flat = { heightAt: () => 10 };
const slope = { heightAt: (x: number) => 10 + 0.2 * x };
const WALL: WallData = { id: "w", start: [0, 0], end: [9, 0], height: 1.5 };

test("the pieces join up, have the right thickness and reach into the ground", () => {
  for (const wall of [WALL, { ...WALL, start: [9, 0], end: [0, 0] } satisfies WallData]) {
    const pieces = toPieces(wall, slope);
    for (const { collider } of pieces) {
      const xs = collider.footprint.map(({ x }) => x);
      const zs = collider.footprint.map(({ z }) => z);
      expect(Math.max(...zs) - Math.min(...zs)).toBeCloseTo(WALL_THICKNESS);
      expect(collider.bottom).toBeLessThanOrEqual(slope.heightAt(Math.min(...xs)) - 0.29);
      expect(collider.top).toBeGreaterThanOrEqual(slope.heightAt(Math.max(...xs) - 0.5) + 1.5);
      expect(collider.top).toBeLessThan(slope.heightAt(Math.max(...xs)) + 1.51);
    }
    for (let x = 0.05; x < 9; x += 0.1) {
      expect(pieces.filter(({ collider }) => isInside({ x, z: 0.03 }, collider.footprint))).toHaveLength(1);
    }
  }
});

test("what is drawn has the measured height everywhere, and is seen from both sides and from above", () => {
  const drawn = drawGardenWalls(toPieces(WALL, slope));
  const see = (from: [number, number, number], to: [number, number, number]) =>
    new THREE.Raycaster(new THREE.Vector3(...from), new THREE.Vector3(...to)).intersectObject(drawn)[0]?.point;
  for (let x = 0.3; x < 9; x += 0.7) {
    expect(see([x, 20, 0.05], [0, -1, 0])?.y).toBeCloseTo(slope.heightAt(x) + 1.5);
    for (const side of [1, -1]) {
      for (const up of [0.05, 0.5, 1.4]) {
        expect(see([x, slope.heightAt(x) + up, 5 * side], [0, 0, -side])?.z).toBeCloseTo((side * WALL_THICKNESS) / 2);
      }
      expect(see([x, slope.heightAt(x) + 1.6, 5 * side], [0, 0, -side])).toBeUndefined();
    }
  }
  expect(see([-5, 10.5, 0], [1, 0, 0])?.x).toBeCloseTo(0);
  expect(see([15, 12.5, 0], [-1, 0, 0])?.x).toBeCloseTo(9);
});

test("the top of a wall does not follow every bump in the ground, but it does follow a hill", () => {
  const bumpy = { heightAt: (x: number) => 10 + 0.2 * x + 0.3 * Math.sin(3 * x) };
  const long: WallData = { ...WALL, end: [30, 0] };
  for (const { corners } of toPieces(long, bumpy)) {
    for (const { x, ground } of corners) expect(Math.abs(ground - 10 - 0.2 * x)).toBeLessThan(0.12);
  }
  // In the village, every wall still stands clearly above the ground on both sides.
  for (const wall of walls) {
    for (const { corners, height } of toPieces(wall, terrain)) {
      for (const { x, z, ground } of corners) expect(ground + height - terrain.heightAt(x, z), wall.id).toBeGreaterThan(0.5);
    }
  }
});

test("the village draws every wall where it is solid", () => {
  village.object.updateMatrixWorld(true);
  for (const { id, footprint } of solid) {
    const x = footprint.reduce((sum, p) => sum + p.x, 0) / 4;
    const z = footprint.reduce((sum, p) => sum + p.z, 0) / 4;
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh)[0];
    expect(hit, id).toBeDefined();
  }
});

test("walls are whitewashed, and some have a blue or ochre band", () => {
  const paints = walls.map(({ id }) => chooseWallPaint(id));
  expect(paints).toEqual(walls.map(({ id }) => chooseWallPaint(id)));
  expect(new Set(paints.map(({ band }) => band)).size).toBe(3);
  const colors = (wall: WallData) => {
    const color = drawGardenWalls(toPieces(wall, flat)).geometry.getAttribute("color");
    return new Set(Array.from({ length: color.count }, (_, i) => color.getX(i).toFixed(3))).size;
  };
  const withBand = walls.find(({ id }) => chooseWallPaint(id).band !== undefined)!;
  expect(colors({ ...withBand, height: 1.5 })).toBe(2);
  expect(colors({ ...withBand, height: 0.9 })).toBe(1);
});

test("the height comes from the pixels that the wall fills, not from those that are partly ground", () => {
  const line = { start: { x: 0, z: 0 }, end: { x: 10, z: 0 } };
  expect(measureHeight(line, ({ x }) => (Math.floor(x * 2) % 2 ? 0.4 : 2))).toBe(2);
  expect(measureHeight(line, ({ x }) => (Math.floor(x * 2) % 3 ? 0.4 : 2))).toBe(2); // only every third
  expect(measureHeight(line, ({ x }) => (x < 1 ? 7 : 1.2))).toBe(1.2); // a tree at one end
  expect(measureHeight(line, () => 9)).toBe(3);
});

test("a wall on a street moves aside, one that only ends there gets shorter", () => {
  const street = [{ width: 4, points: [[-50, 0], [50, 0]] as const }];
  const beside = moveOffRoads({ start: { x: 0, z: 1.9 }, end: { x: 10, z: 1.9 } }, street);
  expect(beside.start.z).toBeCloseTo(2.15, 1);
  expect(beside.end.z).toBe(beside.start.z);
  const across = moveOffRoads({ start: { x: 0, z: 1.9 }, end: { x: 0, z: 12 } }, street);
  expect(across.start).toMatchObject({ x: 0 });
  expect(across.start.z).toBeCloseTo(2.15, 1);
  expect(across.end.z).toBe(12);
  expect(() => moveOffRoads({ start: { x: 0, z: 0 }, end: { x: 9, z: 0 } }, street)).toThrow("on a street");
});

test("a wall that ends just before a house reaches it, and others stay as they are", () => {
  const line = { start: { x: 0, z: 0 }, end: { x: 10, z: 0 } };
  expect(reachHouses(line, ({ x }) => x > 10.6).end.x).toBeCloseTo(10.65, 1);
  expect(reachHouses(line, ({ x }) => x > 12)).toEqual(line);
  expect(reachHouses(line, ({ x }) => x < -0.6).start.x).toBeCloseTo(-0.65, 1);
});

import { readFileSync } from "node:fs";
import * as THREE from "three";
import { expect, test } from "vitest";
import { type BuildingsFile, LEAVES_START, type RoadsFile, type TreeData, type TreePlacesFile, type TreesFile, TRUNK_PART, type WallsFile } from "../../src/world/map-file";
import { distanceToSegment } from "../../src/world/roads";
import { TREES, treeKind } from "../../src/world/styles";
import { readTerrain } from "../../src/world/terrain";
import { createShape, drawTrees, toTrees } from "../../src/world/trees";
import { createVillage } from "../../src/world/village";
import { createFinder } from "../../src/world/walls";
import { type Distances, fitTree, measureTree, toData } from "../../tools/trees";

const read = (path: string) => new Uint8Array(readFileSync(path));
const json = (path: string): unknown => JSON.parse(new TextDecoder().decode(read(path)));
const buildings = json("public/data/buildings.json") as BuildingsFile;
const { trees: data } = json("public/data/trees.json") as TreesFile;
const { places } = json("data/tree-places.json") as TreePlacesFile;
const terrain = readTerrain(read("public/data/terrain.bin").buffer);
const village = createVillage(
  {
    roads: json("public/data/roads.json") as RoadsFile,
    buildings,
    walls: json("public/data/walls.json") as WallsFile,
    trees: { credit: "", licence: "", trees: data },
  },
  terrain,
);
const meshes = village.object.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);
const FLAT = { heightAt: () => 10 };

test("nearly all trees that were found are in the village, close to where they were", () => {
  expect(data.length / places.length).toBeGreaterThan(0.98);
  for (const [x, z, height, radius] of data) {
    expect(places.some(([px, pz]) => Math.hypot(px - x, pz - z) < 1.1)).toBe(true);
    expect(height).toBeGreaterThanOrEqual(2);
    expect(height).toBeLessThan(25);
    expect(radius).toBeGreaterThanOrEqual(0.7);
    expect(radius).toBeLessThan(7);
  }
});

test("no trunk is on a street or in a house or a garden wall", () => {
  const solid = village.colliders.filter(({ id }) => !id.startsWith("t"));
  const finder = createFinder(solid, village.roads);
  const trunks = village.colliders.filter(({ id }) => id.startsWith("t"));
  expect(trunks).toHaveLength(data.length);
  for (const { id, footprint } of trunks) {
    for (const p of footprint) {
      expect(finder.isBuilt(p), id).toBe(false);
      expect(finder.isRoad(p), id).toBe(false);
    }
  }
});

test("leaves do not go into houses, and over a street there is room for a car", () => {
  const houses = createFinder(village.colliders.filter(({ id }) => /^(b|church)/.test(id)), []);
  const wrong: string[] = [];
  data.forEach(([x, z, height, radius], i) => {
    for (let n = 0; n < 12; n++) {
      const angle = (n / 12) * 2 * Math.PI;
      const reach = radius - 0.05;
      if (houses.isBuilt({ x: x + reach * Math.sin(angle), z: z + reach * Math.cos(angle) })) wrong.push(`t${i + 1} house`);
    }
    if (height * LEAVES_START >= 3) return;
    for (const { points, width } of village.roads) {
      for (let k = 1; k < points.length; k++) {
        if (distanceToSegment({ x, z }, points[k - 1]!, points[k]!) < width / 2 + radius - 0.02) wrong.push(`t${i + 1} street`);
      }
    }
  });
  expect(wrong).toEqual([]);
});

test("the player and the car start away from trees", () => {
  for (const spawn of village.spawnPoints) {
    expect(Math.min(...data.map(([x, z]) => Math.hypot(x - spawn.x, z - spawn.z)))).toBeGreaterThan(2);
  }
});

test("every tree is drawn once, where it is solid and with its own size", () => {
  expect(meshes.reduce((sum, mesh) => sum + mesh.count, 0)).toBe(data.length);
  const drawn = meshes.flatMap((mesh) =>
    Array.from({ length: mesh.count }, (_, i) => {
      const matrix = new THREE.Matrix4();
      mesh.getMatrixAt(i, matrix);
      const [place, turn, size] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3()];
      matrix.decompose(place, turn, size);
      return { place, size };
    }),
  );
  const byPlace = new Map(drawn.map((d) => [`${d.place.x.toFixed(1)},${d.place.z.toFixed(1)}`, d]));
  for (const [x, z, height, radius] of data) {
    const { place, size } = byPlace.get(`${Math.fround(x).toFixed(1)},${Math.fround(z).toFixed(1)}`)!;
    expect(place.y).toBeCloseTo(village.heightAt(x, z), 3);
    expect(size.y).toBeCloseTo(height, 3);
    expect(size.x).toBeCloseTo(radius, 3);
  }
});

test("trees are cheap: one shape for each kind, and few triangles", () => {
  expect(new Set(meshes.map(({ geometry }) => geometry)).size).toBe(3);
  expect(new Set(meshes.map(({ material }) => material)).size).toBe(1);
  const triangles = meshes.reduce((sum, m) => sum + (m.count * m.geometry.getAttribute("position").count) / 3, 0);
  expect(triangles).toBeLessThan(120_000);
  expect(meshes.length).toBeLessThan(50);
});

test("a shape fits in its size, is closed, and can be seen from all sides", () => {
  for (const kind of Object.keys(TREES) as (keyof typeof TREES)[]) {
    const geometry = createShape(kind);
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox!;
    expect(max.y).toBeLessThanOrEqual(1);
    expect(max.y).toBeGreaterThan(0.93);
    expect(min.y).toBeLessThan(-0.1);
    expect(Math.max(max.x, max.z, -min.x, -min.z)).toBeLessThanOrEqual(1);
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial());
    const see = (from: THREE.Vector3, to: THREE.Vector3) => new THREE.Raycaster(from, to).intersectObject(mesh)[0];
    for (let n = 0; n < 12; n++) {
      const out = new THREE.Vector3(Math.sin(n / 2), 0, Math.cos(n / 2));
      const leaves = see(out.clone().multiplyScalar(5).setY(0.7), out.clone().negate());
      expect(leaves!.point.length()).toBeGreaterThan(0.6);
      const trunk = see(out.clone().multiplyScalar(5).setY(0.2), out.clone().negate());
      expect(Math.hypot(trunk!.point.x, trunk!.point.z)).toBeLessThanOrEqual(TRUNK_PART + 1e-6);
    }
    expect(see(new THREE.Vector3(0.1, 5, 0.1), new THREE.Vector3(0, -1, 0))!.point.y).toBeGreaterThan(0.85);
  }
});

test("only the trunk is solid, up to the leaves", () => {
  const [tree] = toTrees([[3, 4, 5, 2]], FLAT);
  expect(tree!.collider.top).toBeCloseTo(12);
  expect(tree!.collider.bottom).toBeLessThan(10);
  for (const p of tree!.collider.footprint) expect(Math.abs(p.x - 3)).toBeCloseTo(0.16);
  expect(tree!.kind).toBe(treeKind(5));
  expect(drawTrees(toTrees([[0, 0, 3, 1], [1, 1, 12, 3], [200, 0, 3, 1]], FLAT))).toHaveLength(3);
});

const open: Distances = { toRoad: () => 10, toHouse: () => 10, toWall: () => 10 };
const TREE = { x: 0, z: 0, height: 4, radius: 2 };

test("a tree with room stays as it is, and others move, shrink or go away", () => {
  expect(fitTree(TREE, open)).toEqual(TREE);
  const beside = fitTree(TREE, { ...open, toHouse: ({ x }) => x + 0.5 })!;
  expect(beside.x).toBeCloseTo(0.3);
  expect(beside.radius).toBeCloseTo(0.8);
  expect(fitTree(TREE, { ...open, toHouse: () => 1.5 })!.radius).toBe(1.5);
  expect(fitTree(TREE, { ...open, toRoad: () => 1.2 })!.radius).toBe(1.2);
  expect(fitTree({ ...TREE, height: 9 }, { ...open, toRoad: () => 1.2 })!.radius).toBe(2); // high enough
  expect(fitTree(TREE, { ...open, toRoad: () => -3 })).toBeUndefined();
  expect(fitTree(TREE, { ...open, toWall: () => 0 })).toBeUndefined();
});

test("the height is that of the leaves, not of the roof beside them", () => {
  const above = ({ x }: { x: number }): number => (x > 1 ? NaN : x < -2.1 ? 20 : 4 + x);
  expect(measureTree({ x: 0, z: 0 }, 2, above)).toBe(5);
  expect(toData({ x: 1.234, z: 5, height: 4.06, radius: 1.99 })).toEqual([1.23, 5, 4.1, 1.9] satisfies TreeData);
});

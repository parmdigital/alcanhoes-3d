import { readFileSync } from "node:fs";
import * as THREE from "three";
import { expect, test } from "vitest";
import type { Point, Road } from "../../src/contracts/world";
import { drawEaves, type Eave, planEaves, THICKNESS } from "../../src/world/eaves";
import type { BuildingsFile, RoadsFile, TreesFile, RoofData, WallsFile } from "../../src/world/map-file";
import { planOpenings } from "../../src/world/openings";
import { drawRoads, surfaceOn } from "../../src/world/roads";
import { roofHeight } from "../../src/world/roofs";
import { chooseStyles, chooseTiles } from "../../src/world/styles";
import { createTerrain, readTerrain } from "../../src/world/terrain";
import { tilesAt } from "../../src/world/tiles";
import { createVillage } from "../../src/world/village";
import { createFinder, isInside } from "../../src/world/walls";

const read = (name: string) => new Uint8Array(readFileSync(`public/data/${name}`));
const json = (name: string): unknown => JSON.parse(new TextDecoder().decode(read(name)));
const file = json("buildings.json") as BuildingsFile;
const { colliders: solid, roads, heightAt } = createVillage({
  roads: json("roads.json") as RoadsFile,
  buildings: file,
  walls: json("walls.json") as WallsFile,
  trees: json("trees.json") as TreesFile,
}, readTerrain(read("terrain.bin").buffer));
const colliders = solid.slice(0, file.buildings.length); // walls and trees come after the houses
const finder = createFinder(colliders, roads);
const isWalled = createFinder(solid.slice(file.buildings.length), []).isBuilt;
const roofs = file.buildings.map(({ roof }) => roof);
const eaves = colliders.map(({ footprint }, i) => planEaves(footprint, roofs[i]!, finder.isBuilt));

const box = (x: number, z: number, width = 10, depth = 6): Point[] => [
  { x, z },
  { x: x + width, z },
  { x: x + width, z: z + depth },
  { x, z: z + depth },
];
const GABLE: RoofData = { kind: "gable", altitude: 6, at: [0, 3], fall: [0, 0.4] };
const nothing = (): boolean => false;
const between = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t });

test("nearly every sloping roof has eaves, and no flat one has", () => {
  const sloping = eaves.filter((_, i) => roofs[i]!.kind !== "flat");
  expect(sloping.filter((some) => some.length > 0).length / sloping.length).toBeGreaterThan(0.9);
  eaves.forEach((some, i) => {
    if (roofs[i]!.kind === "flat") expect(some).toEqual([]);
  });
});

test("no eave goes into a house, not even into its own", () => {
  const wrong = new Set<string>();
  eaves.forEach((some, i) => {
    for (const { start, end, outerStart, outerEnd } of some) {
      const steps = Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / 0.1);
      for (let n = 1; n < steps; n++) {
        for (const out of [0.3, 0.6, 1]) {
          const p = between(between(start, end, n / steps), between(outerStart, outerEnd, n / steps), out);
          // A centimetre of a corner does not show.
          const isDeep = [[0.02, 0], [-0.02, 0], [0, 0.02], [0, -0.02]].every(([x, z]) =>
            finder.isBuilt({ x: p.x + x!, z: p.z + z! }),
          );
          if (isDeep) wrong.add(colliders[i]!.id);
        }
      }
    }
  });
  expect([...wrong]).toEqual([]);
});

test("no eave hangs in front of a door or a window", () => {
  const styles = chooseStyles(colliders.map(({ id }) => id), (i) => finder.buildingsNear(i, 3));
  let looked = 0;
  eaves.forEach((some, i) => {
    const roof = roofs[i]!;
    const openings = planOpenings({ collider: colliders[i]!, roof }, styles[i]!, { finder, isWalled, heightAt });
    for (const { start, outerStart, outerEnd } of some) {
      for (const o of openings.filter(({ wall }) => wall.start === start)) {
        const t = o.along / o.wall.length;
        const edge = roofHeight(roof, between(outerStart, outerEnd, t)) - THICKNESS;
        expect(edge, colliders[i]!.id).toBeGreaterThan(o.top + 0.13);
        looked++;
      }
    }
  });
  expect(looked).toBeGreaterThan(1000);
});

test("the eaves of a house meet at its corners", () => {
  const some = planEaves(box(0, 0), GABLE, nothing);
  expect(some).toHaveLength(4);
  const near = (p: Point, q: Point): boolean => Math.hypot(p.x - q.x, p.z - q.z) < 1e-9;
  for (const { outerEnd } of some) expect(some.filter(({ outerStart }) => near(outerStart, outerEnd))).toHaveLength(1);
  const xs = some.map(({ outerStart }) => outerStart.x).sort((a, b) => a - b);
  expect(xs[0]).toBeCloseTo(-0.25);
  expect(xs[3]).toBeCloseTo(10.25);
});

test("in a narrow slot no eave is turned inside out", () => {
  const slot = [{ x: 4, z: 6 }, { x: 4, z: 5 }, { x: 3.6, z: 5 }, { x: 3.6, z: 6 }];
  const [a, b, c, d] = box(0, 0);
  const some = planEaves([a!, b!, c!, ...slot, d!], GABLE, nothing);
  expect(some.length).toBeGreaterThan(4);
  for (const { start, end, outerStart, outerEnd } of some) {
    const along = (outerEnd.x - outerStart.x) * (end.x - start.x) + (outerEnd.z - outerStart.z) * (end.z - start.z);
    expect(along).toBeGreaterThan(0);
  }
});

test("there is no eave against a neighbour, or in a very narrow gap", () => {
  const walls = (other: Point[]): Eave[] =>
    planEaves(box(0, 0), GABLE, (p) => isInside(p, box(0, 0)) || isInside(p, other));
  const isEast = ({ start, end }: Eave): boolean => start.x === 10 && end.x === 10;
  expect(walls(box(10, 0)).some(isEast)).toBe(false);
  expect(walls(box(10.4, 0)).some(isEast)).toBe(false);
  expect(walls(box(10, 0))).toHaveLength(3);
  expect(walls(box(10.6, 0)).some(isEast)).toBe(true);
});

test("the tiles of the eaves face up, go on from those of the roof, and the underside faces down", () => {
  const house = { collider: { id: "a", footprint: box(0, 0), bottom: 0, top: 6 }, roof: GABLE };
  const { geometry } = drawEaves([house], nothing);
  const [plain, tiled] = geometry.groups as [THREE.BufferGeometry["groups"][0], THREE.BufferGeometry["groups"][0]];
  const normal = geometry.getAttribute("normal");
  const position = geometry.getAttribute("position");
  const uv = geometry.getAttribute("uv");
  for (let i = tiled.start; i < tiled.start + tiled.count; i++) {
    expect(normal.getY(i)).toBeGreaterThan(0.5);
    const p = { x: position.getX(i), z: position.getZ(i) };
    expect(position.getY(i)).toBeCloseTo(roofHeight(GABLE, p));
    expect([uv.getX(i), uv.getY(i)]).toEqual(tilesAt(GABLE, p).map((value) => expect.closeTo(value, 4)));
  }
  let down = 0;
  for (let i = plain.start; i < plain.start + plain.count; i++) {
    expect(normal.getY(i)).toBeLessThan(0.01);
    if (normal.getY(i) < -0.5) down++;
  }
  expect(down).toBe(tiled.count);
});

test("rows of tiles lie across the slope, on both sides of the ridge", () => {
  const [across, down] = tilesAt(GABLE, { x: 2, z: 4 });
  expect(tilesAt(GABLE, { x: 2, z: 2 })[1]).toBeCloseTo(down);
  expect(tilesAt(GABLE, { x: 5, z: 4 })[1]).toBeCloseTo(down); // along the ridge, the same row
  expect(Math.abs(tilesAt(GABLE, { x: 3, z: 4 })[0] - across)).toBeCloseTo(1); // four tiles of 25 cm
  // One metre on the map is 1.077 m on the slope. The picture shows four rows of 42 cm.
  expect(down).toBeCloseTo(Math.hypot(1, 0.4) / 1.68);
});

test("the tiles of a house are always the same, and the village has all colours of them", () => {
  const colors = colliders.map(({ id }) => chooseTiles(id));
  expect(colors).toEqual(colliders.map(({ id }) => chooseTiles(id)));
  expect(new Set(colors).size).toBe(5);
});

const line = (z: number): Point[] => [{ x: -20, z }, { x: 20, z }];
const WIDE: Road = { id: "wide", surface: "road", width: 6, points: line(0) };
const SIDE: Road = { id: "side", surface: "road", width: 4, points: [{ x: 0, z: 0 }, { x: 0, z: 20 }] };

test("a wide street has calçada on both sides, and a narrow one has none", () => {
  const at = (road: Road, z: number): string => surfaceOn([road], { x: 9, z });
  for (const side of [-1, 1]) {
    expect(at(WIDE, side * 2.35)).toBe("road");
    expect(at(WIDE, side * 2.45)).toBe("calcada");
    expect(at(WIDE, side * 2.95)).toBe("calcada");
    expect(at(WIDE, side * 3.05)).toBe("grass");
    expect(at({ ...WIDE, width: 4 }, side * 1.95)).toBe("road");
  }
  expect(at({ ...WIDE, surface: "dirt" }, 2.9)).toBe("dirt");
});

test("the calçada is open where another street comes in", () => {
  for (const order of [[WIDE, SIDE], [SIDE, WIDE]]) {
    expect(surfaceOn(order, { x: 0, z: 2.7 })).toBe("road");
    expect(surfaceOn(order, { x: 3, z: 2.7 })).toBe("calcada");
    expect(surfaceOn(order, { x: 0, z: -2.7 })).toBe("calcada");
  }
});

test("what is drawn of the calçada is what is under the feet", () => {
  const flat = createTerrain({ x: -40, z: -40, spacing: 80, columns: 2, rows: 2, heights: [0, 0, 0, 0] });
  const meshes = drawRoads([WIDE, SIDE], flat);
  for (let i = 0; i < 400; i++) {
    const p = { x: ((i * 0.7548776662) % 1) * 30 - 15, z: ((i * 0.5698402909) % 1) * 12 - 4 };
    const ray = new THREE.Raycaster(new THREE.Vector3(p.x, 9, p.z), new THREE.Vector3(0, -1, 0));
    const seen = ray.intersectObjects(meshes)[0]?.object.name;
    const surface = surfaceOn([WIDE, SIDE], p);
    expect(seen, `${p.x}, ${p.z}`).toBe(surface === "grass" ? undefined : `roads-${surface}`);
  }
});

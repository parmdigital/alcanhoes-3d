import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, expect, test, vi } from "vitest";
import type { Collider, Point, Road } from "../../src/contracts/world";
import type { BuildingsFile, RoadsFile, TreesFile, WallsFile } from "../../src/world/map-file";
import { drawRoads, surfaceOn } from "../../src/world/roads";
import { roofHeight } from "../../src/world/roofs";
import { createTerrain, readTerrain } from "../../src/world/terrain";
import { createVillage, loadVillage } from "../../src/world/village";
import { readHouses } from "./houses";

const read = (name: string) => new Uint8Array(readFileSync(`public/data/${name}`));
const json = (name: string): unknown => JSON.parse(new TextDecoder().decode(read(name)));
const village = createVillage({
  roads: json("roads.json") as RoadsFile,
  buildings: json("buildings.json") as BuildingsFile,
  walls: json("walls.json") as WallsFile,
  trees: json("trees.json") as TreesFile,
}, readTerrain(read("terrain.bin").buffer));
village.object.updateMatrixWorld(true);
// The church, walls and trees come after the houses. They have their own tests.
const houses = village.colliders.slice(0, readHouses().buildings.length);
const church = village.colliders.filter(({ id }) => id.startsWith("church"));

afterEach(() => vi.unstubAllGlobals());

/** Counts crossings of a line to the east. An odd number means that the point is inside. */
function isInside(p: Point, outline: readonly Point[]): boolean {
  const crossings = outline.filter((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z);
  });
  return crossings.length % 2 === 1;
}

interface Seen {
  name: string;
  y: number;
}

/**
 * Finds what is seen from above. Testing every triangle for every point takes too long, so they are
 * first sorted into squares of 10 metres. Only triangles that face up count, as on the screen.
 */
function lookDown(object: THREE.Object3D): (x: number, z: number) => Seen | undefined {
  const squares = new Map<string, { name: string; corners: THREE.Vector3[] }[]>();
  const square = (value: number): number => Math.floor(value / 10);
  object.traverse((mesh) => {
    if (!(mesh instanceof THREE.Mesh) || ["eaves", "trees"].includes(mesh.name)) return; // they have their own tests
    const original = mesh.geometry as THREE.BufferGeometry;
    const geometry = original.index ? original.toNonIndexed() : original;
    const position = geometry.getAttribute("position");
    for (let i = 0; i < position.count; i += 3) {
      const corners = [0, 1, 2].map((n) => new THREE.Vector3().fromBufferAttribute(position, i + n));
      if (new THREE.Triangle(...(corners as [never, never, never])).getNormal(new THREE.Vector3()).y < 1e-6) continue;
      const xs = corners.map((c) => c.x);
      const zs = corners.map((c) => c.z);
      // The ground past the area is huge, and is not looked at further than 30 m out.
      for (let sx = square(Math.max(-280, Math.min(...xs))); sx <= square(Math.min(280, Math.max(...xs))); sx++) {
        for (let sz = square(Math.max(-280, Math.min(...zs))); sz <= square(Math.min(280, Math.max(...zs))); sz++) {
          const key = `${sx},${sz}`;
          squares.set(key, [...(squares.get(key) ?? []), { name: mesh.name, corners }]);
        }
      }
    }
  });
  return (x, z) => {
    let seen: Seen | undefined;
    for (const { name, corners } of squares.get(`${square(x)},${square(z)}`) ?? []) {
      const [a, b, c] = corners as [THREE.Vector3, THREE.Vector3, THREE.Vector3];
      const size = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z);
      const u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / size;
      const v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / size;
      if (u < -1e-9 || v < -1e-9 || u + v > 1 + 1e-9) continue;
      const y = a.y + u * (b.y - a.y) + v * (c.y - a.y);
      if (!seen || y > seen.y) seen = { name, y };
    }
    return seen;
  };
}
const seenFromAbove = lookDown(village.object);

test("the village that is drawn is the village in the data, and lies on the ground", () => {
  const problems: string[] = [];
  const count: Record<string, number> = {};
  const total = 40_000;
  for (let i = 1; i <= total; i++) {
    // Spread evenly over the area, without a pattern that follows the squares of the ground.
    const x = (((i * 0.7548776662) % 1) - 0.5) * 499;
    const z = (((i * 0.5698402909) % 1) - 0.5) * 499;
    const isIn = (c: Collider): boolean => isInside({ x, z }, c.footprint);
    const building = houses.some(isIn) ? "buildings" : church.some(isIn) ? "church" : undefined;
    const surface = village.surfaceAt(x, z);
    const expected = building ?? (surface === "grass" ? "ground" : `roads-${surface}`);
    const seen = seenFromAbove(x, z);
    count[expected] = (count[expected] ?? 0) + 1;
    if (seen?.name === "church" && expected !== "buildings") continue; // its roof sticks out, see church.test.ts
    if (seen?.name !== expected) problems.push(`${x}, ${z}: ${seen?.name} instead of ${expected}`);
    else if (!building) {
      const above = seen.y - village.heightAt(x, z);
      if (Math.abs(above) > 0.05) problems.push(`${expected} is ${above} m above the feet at ${x}, ${z}`);
    }
  }
  // The round bends are drawn with 16 corners, so a few points right at the side of a road differ.
  expect(problems.length, problems.slice(0, 20).join("\n")).toBeLessThan(total / 1000);
  expect(count["buildings"]).toBeGreaterThan(3000);
  expect(count["roads-road"]).toBeGreaterThan(1000);
});

test("the ground goes on past the edge of the area, without a step", () => {
  for (let along = -249; along < 250; along += 9.7) {
    for (const [x, z] of [[along, -262], [along, 262], [-262, along], [262, along]] as const) {
      const seen = seenFromAbove(x, z);
      if (seen?.name === "ground") expect(seen.y).toBeCloseTo(village.heightAt(x, z), 3);
    }
  }
});

// Read from the DGT files with another library (geotiff.js), at points of the streets.
test.each([
  ["Avenida Félix da Silva Figueiredo", -183.34, 19.74, 52.49],
  ["Avenida Félix da Silva Figueiredo", -55.99, 210.48, 53.69],
  ["a street in the west", -197.8, -157.32, 55.11],
  ["Rua Major Areosa Feio", -210.62, -187.2, 55.81],
  ["Rua Cidade de Santarém", -7.61, -34.03, 61.65],
  ["Rua António Bastos", -87.9, -157.3, 61.48],
  ["Rua Primeiro de Dezembro", -123.88, -112.83, 59.22],
  ["Beco do Forno", 78.11, 136.99, 63.4],
  ["Rua Paulino da Cunha e Silva", -137.82, -224.13, 60.71],
  ["the village centre", 0, 0, 64.17],
])("the altitude is right at %s", (_name, x, z, altitude) => {
  expect(Math.abs(village.heightAt(x, z) - altitude)).toBeLessThan(0.5);
});

const roofs = new Map((json("buildings.json") as BuildingsFile).buildings.map((b) => [b.id, b.roof]));

test("no wall ends above the ground, and no ground comes through a roof", () => {
  const problems: string[] = [];
  for (const { id, footprint, bottom, top } of houses) {
    footprint.forEach((a, i) => {
      const b = footprint[(i + 1) % footprint.length]!;
      for (let t = 0; t < 1; t += 0.01) {
        const p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
        const height = village.heightAt(p.x, p.z);
        const roof = roofHeight(roofs.get(id)!, p);
        if (!(height > bottom)) problems.push(`${id} floats at ${p.x}, ${p.z}`);
        if (!(roof > height + 1)) problems.push(`${id} is buried at ${p.x}, ${p.z}`);
        if (!(roof < top + 0.001)) problems.push(`${id} is higher than its top at ${p.x}, ${p.z}`);
      }
    });
  }
  expect(problems).toEqual([]);
});

test("the roofs that are drawn are as high as the LiDAR measured them", () => {
  // Read from the DGT files with another library (geotiff.js), at 200 places on roofs of
  // the map, and then at 50 places on roofs that were missing on it.
  const places = JSON.parse(readFileSync("tests/world/roof-heights.json", "utf8")) as number[][];
  const errors = (some: number[][]) =>
    some.map(([x, z, height]) => Math.abs(seenFromAbove(x!, z!)!.y - height!)).sort((a, b) => a - b);
  expect(places).toHaveLength(250);
  const onMap = errors(places.slice(0, 200));
  const added = errors(places.slice(200));
  expect(onMap[100]).toBeLessThan(0.3);
  expect(added[25]).toBeLessThan(0.3);
  // Three quarters of them. The rest is under trees, or where a simple shape is not enough.
  expect(onMap[150]).toBeLessThan(0.8);
});

test("the camera can use the height of a building: no roof is higher than its top", () => {
  const mesh = village.object.getObjectByName("buildings") as THREE.Mesh;
  mesh.geometry.computeBoundingBox();
  const tops = houses.map((c) => c.top);
  expect(mesh.geometry.boundingBox!.max.y).toBeCloseTo(Math.max(...tops), 2);
  for (const c of houses) {
    const middle = c.footprint.reduce((s, p) => ({ x: s.x + p.x, z: s.z + p.z }), { x: 0, z: 0 });
    const p = { x: middle.x / c.footprint.length, z: middle.z / c.footprint.length };
    if (isInside(p, c.footprint)) expect(roofHeight(roofs.get(c.id)!, p)).toBeLessThan(c.top + 0.001);
  }
});

test("the church is where OpenStreetMap has it", () => {
  // The middle of the church in the street map. The church comes from the LiDAR, so if the two
  // agree, the village is not mirrored or moved.
  const middle = { x: -16.7, z: -9.1 };
  expect([...houses, ...church].filter((c) => isInside(middle, c.footprint))).toEqual([church[0]]);
  expect(seenFromAbove(middle.x, middle.z)?.name).toBe("church");
});

/** Only the triangles around a place, because looking through all of them for every wall is slow. */
function inSquares(mesh: THREE.Mesh): (place: THREE.Vector3) => THREE.Mesh {
  const SIZE = 10;
  const corners = mesh.geometry.getAttribute("position");
  const squares = new Map<string, number[]>();
  for (let i = 0; i < corners.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(corners, i + k));
    const box = new THREE.Box3().setFromPoints([a!, b!, c!]).expandByScalar(0.1);
    for (let x = Math.floor(box.min.x / SIZE); x <= Math.floor(box.max.x / SIZE); x++) {
      for (let z = Math.floor(box.min.z / SIZE); z <= Math.floor(box.max.z / SIZE); z++) {
        const square = squares.get(`${x},${z}`) ?? [];
        squares.set(`${x},${z}`, square);
        square.push(...a!.toArray(), ...b!.toArray(), ...c!.toArray());
      }
    }
  }
  const meshes = new Map(
    [...squares].map(([key, positions]) => {
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
      return [key, new THREE.Mesh(geometry, new THREE.MeshBasicMaterial())];
    }),
  );
  return ({ x, z }) => meshes.get(`${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`) ?? new THREE.Mesh();
}

test("all walls can be seen from outside", () => {
  const near = inSquares(village.object.getObjectByName("buildings") as THREE.Mesh);
  const hidden: string[] = [];
  for (const { id, footprint, bottom } of houses) {
    footprint.forEach((a, i) => {
      const b = footprint[(i + 1) % footprint.length]!;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      // 2 cm in front of the wall, on the side that is not in the building.
      const side = { x: (-(b.z - a.z) / length) * 0.02, z: ((b.x - a.x) / length) * 0.02 };
      const out = isInside({ x: middle.x + side.x, z: middle.z + side.z }, footprint) ? -1 : 1;
      const eye = new THREE.Vector3(middle.x + out * side.x, bottom + 1, middle.z + out * side.z);
      const towards = new THREE.Vector3(-out * side.x, 0, -out * side.z).normalize();
      if (new THREE.Raycaster(eye, towards, 0, 0.05).intersectObject(near(eye)).length === 0) hidden.push(id);
    });
  }
  expect(hidden).toEqual([]);
});

test("the village is light to draw", () => {
  let meshes = 0;
  village.object.traverse((o) => (meshes += o instanceof THREE.Mesh ? 1 : 0));
  // Most are squares of doors and windows, and only those in view are drawn. The limit for the game is 200.
  expect(meshes).toBeLessThanOrEqual(80);
});

test("a place on a road has the surface of that road", () => {
  const line = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }];
  const roads: Road[] = [{ id: "a", surface: "calcada", width: 4, points: line }];
  expect(surfaceOn(roads, { x: 5, z: 1.9 })).toBe("calcada");
  expect(surfaceOn(roads, { x: 5, z: 2.1 })).toBe("grass");
  expect(surfaceOn(roads, { x: 11.9, z: 9 })).toBe("calcada");
  expect(surfaceOn(roads, { x: 10, z: 12.1 })).toBe("grass");
});

test("a bend in a road has no gap on the outside", () => {
  const points = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }];
  const flat = createTerrain({ x: -9, z: -9, spacing: 30, columns: 2, rows: 2, heights: [0, 0, 0, 0] });
  const [mesh] = drawRoads([{ id: "a", surface: "road", width: 4, points }], flat);
  const seen = (x: number, z: number): boolean =>
    new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh!)
      .length > 0;
  expect(seen(11.3, -1.3)).toBe(true);
  expect(seen(12, -2)).toBe(false);
});

test("the player starts on a road, next to the centre and outside the buildings", () => {
  const start = village.spawnPoints.find((spawn) => spawn.kind === "player")!;
  expect(Math.hypot(start.x, start.z)).toBeLessThan(20);
  expect(["road", "calcada"]).toContain(village.surfaceAt(start.x, start.z));
  expect(seenFromAbove(start.x, start.z)?.name).toMatch(/^roads-(road|calcada)$/);
});

test("loading gives the same village, or an error if a file is missing", async () => {
  const files = async (url: string) => new Response(read(url.replace("/data/", "")));
  vi.stubGlobal("fetch", files);
  expect((await loadVillage()).colliders).toEqual(village.colliders);
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  await expect(loadVillage()).rejects.toThrow("Could not load");
  vi.stubGlobal("fetch", async (url: string) => (url.includes("terrain") ? new Response("no") : files(url)));
  await expect(loadVillage()).rejects.toThrow("terrain.bin is damaged");
});

test("houses, the church, eaves, walls and trees give shadows, and everything takes them", () => {
  const casts = new Map<string, boolean>();
  for (const part of village.object.children) {
    expect(part.receiveShadow, part.name).toBe(true);
    casts.set(part.name, part.castShadow);
  }
  expect([...casts].filter(([, cast]) => cast).map(([name]) => name).sort()).toEqual(["buildings", "church", "eaves", "garden-walls", "trees"]);
  expect(casts.size).toBeGreaterThan(6);
});

import { readFileSync } from "node:fs";
import * as THREE from "three";
import { afterEach, expect, test, vi } from "vitest";
import type { Point, Road } from "../../src/contracts/world";
import type { BuildingsFile, RoadsFile } from "../../src/world/map-file";
import { drawRoads, surfaceOn } from "../../src/world/roads";
import { createVillage, loadVillage } from "../../src/world/village";

const read = (name: string): string => readFileSync(`public/data/${name}`, "utf8");
const village = createVillage(
  JSON.parse(read("roads.json")) as RoadsFile,
  JSON.parse(read("buildings.json")) as BuildingsFile,
);
village.object.updateMatrixWorld(true);

afterEach(() => vi.unstubAllGlobals());

/** Counts crossings of a line to the east. An odd number means that the point is inside. */
function isInside(p: Point, outline: readonly Point[]): boolean {
  const crossings = outline.filter((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    return a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z);
  });
  return crossings.length % 2 === 1;
}

/** What is seen from above. Only draws the side that faces up, as on the screen. */
function seenFromAbove(x: number, z: number): { name: string; y: number } {
  const ray = new THREE.Raycaster(new THREE.Vector3(x, 500, z), new THREE.Vector3(0, -1, 0));
  const hit = ray.intersectObject(village.object)[0]!;
  return { name: hit.object.name, y: hit.point.y };
}

test("the village that is drawn is the village in the data", () => {
  const problems: string[] = [];
  const count: Record<string, number> = {};
  // Odd steps, so that the points fall on all sorts of places.
  for (let x = -249; x < 250; x += 7.3) {
    for (let z = -249; z < 250; z += 7.7) {
      const building = village.colliders.some((c) => isInside({ x, z }, c.footprint));
      const surface = village.surfaceAt(x, z);
      const expected = building ? "buildings" : surface === "grass" ? "ground" : `roads-${surface}`;
      const { name, y } = seenFromAbove(x, z);
      count[name] = (count[name] ?? 0) + 1;
      if (name !== expected) problems.push(`${x}, ${z}: ${name} instead of ${expected}`);
      if (!building && Math.abs(y - village.heightAt(x, z)) > 0.05) problems.push(`height ${x}, ${z}`);
    }
  }
  // The round bends are drawn with 16 corners, so a point right at the side of a road may differ.
  expect(problems.length, problems.join("\n")).toBeLessThanOrEqual(2);
  expect(count["buildings"]).toBeGreaterThan(300);
  expect(count["roads-road"]).toBeGreaterThan(100);
});

test("the church is where OpenStreetMap has it", () => {
  // The middle of the church in the street map. The buildings come from Microsoft, so if the two
  // agree, the village is not mirrored or moved.
  const church = { x: -16.7, z: -9.1 };
  expect(village.colliders.filter((c) => isInside(church, c.footprint))).toHaveLength(1);
  expect(seenFromAbove(church.x, church.z).name).toBe("buildings");
});

test("all walls can be seen from outside", () => {
  const mesh = village.object.getObjectByName("buildings") as THREE.Mesh;
  const hidden: string[] = [];
  for (const { id, footprint, bottom } of village.colliders) {
    footprint.forEach((a, i) => {
      const b = footprint[(i + 1) % footprint.length]!;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
      // 2 cm in front of the wall, on the side that is not in the building.
      const side = { x: (-(b.z - a.z) / length) * 0.02, z: ((b.x - a.x) / length) * 0.02 };
      const out = isInside({ x: middle.x + side.x, z: middle.z + side.z }, footprint) ? -1 : 1;
      const eye = new THREE.Vector3(middle.x + out * side.x, bottom + 1, middle.z + out * side.z);
      const towards = new THREE.Vector3(-out * side.x, 0, -out * side.z).normalize();
      if (new THREE.Raycaster(eye, towards, 0, 0.05).intersectObject(mesh).length === 0) hidden.push(id);
    });
  }
  expect(hidden).toEqual([]);
});

test("the village is light to draw", () => {
  let meshes = 0;
  village.object.traverse((o) => (meshes += o instanceof THREE.Mesh ? 1 : 0));
  expect(meshes).toBeLessThanOrEqual(6);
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
  const [mesh] = drawRoads([{ id: "a", surface: "road", width: 4, points }], 0);
  const seen = (x: number, z: number): boolean =>
    new THREE.Raycaster(new THREE.Vector3(x, 9, z), new THREE.Vector3(0, -1, 0)).intersectObject(mesh!)
      .length > 0;
  expect(seen(11.3, -1.3)).toBe(true);
  expect(seen(12, -2)).toBe(false);
});

test("the player starts on a road, next to the centre and outside the buildings", () => {
  const start = village.spawnPoints.find((spawn) => spawn.kind === "player")!;
  expect(Math.hypot(start.x, start.z)).toBeLessThan(20);
  expect(village.surfaceAt(start.x, start.z)).toBe("road");
  expect(seenFromAbove(start.x, start.z).name).toBe("roads-road");
});

test("loading gives the same village, or an error if a file is missing", async () => {
  const files = async (url: string) => new Response(read(url.replace("/data/", "")));
  vi.stubGlobal("fetch", files);
  expect((await loadVillage()).colliders).toEqual(village.colliders);
  vi.stubGlobal("fetch", async () => new Response("", { status: 404 }));
  await expect(loadVillage()).rejects.toThrow("Could not load");
});

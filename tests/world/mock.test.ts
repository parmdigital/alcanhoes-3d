import * as THREE from "three";
import { beforeAll, expect, test } from "vitest";
import type { World } from "../../src/contracts/world";
import { loadMockWorld } from "../../src/world/mock";

let world: World;
beforeAll(async () => {
  world = await loadMockWorld();
  world.object.updateMatrixWorld(true);
});

function find(name: string): THREE.Mesh {
  const mesh = world.object.getObjectByName(name);
  if (!(mesh instanceof THREE.Mesh)) throw new Error(`no mesh called ${name}`);
  return mesh;
}

test("heightAt matches the ground that is drawn", () => {
  const ground = find("ground");
  for (let x = -97; x < 100; x += 13) {
    for (let z = -97; z < 100; z += 7) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 500, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObject(ground)[0];
      expect(hit?.point.y, `at ${x}, ${z}`).toBeCloseTo(world.heightAt(x, z), 4);
    }
  }
});

test("the ground climbs to the north", () => {
  expect(world.heightAt(0, -100)).toBeGreaterThan(world.heightAt(0, 0) + 5);
});

test("the ten buildings are drawn where they collide, and none floats", () => {
  expect(world.colliders).toHaveLength(10);
  for (const collider of world.colliders) {
    const mesh = find(collider.id);
    const position = mesh.geometry.getAttribute("position");
    const drawn = Array.from({ length: position.count }, (_, i) =>
      new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld),
    );
    for (const corner of collider.footprint) {
      const here = drawn.filter((v) => Math.hypot(v.x - corner.x, v.z - corner.z) < 0.001);
      const heights = here.map((v) => v.y);
      expect(Math.min(...heights), collider.id).toBeCloseTo(collider.bottom, 4);
      expect(Math.max(...heights), collider.id).toBeCloseTo(collider.top, 4);
      expect(collider.bottom).toBeLessThanOrEqual(world.heightAt(corner.x, corner.z));
    }
  }
});

test("there are two roads, and surfaceAt knows them", () => {
  expect(world.roads).toHaveLength(2);
  expect(world.surfaceAt(0, 50)).toBe("road");
  expect(world.surfaceAt(50, 0)).toBe("calcada");
  expect(world.surfaceAt(50, 50)).toBe("grass");
});

test("spawn points are inside the bounds and on a road", () => {
  for (const { x, z } of world.spawnPoints) {
    expect(x > world.bounds.minX && x < world.bounds.maxX).toBe(true);
    expect(z > world.bounds.minZ && z < world.bounds.maxZ).toBe(true);
    expect(world.surfaceAt(x, z)).not.toBe("grass");
  }
});

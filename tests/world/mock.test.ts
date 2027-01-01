import * as THREE from "three";
import { beforeAll, expect, test } from "vitest";
import type { Point, World } from "../../src/contracts/world";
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

/** Ray casting: a point is inside if a line from it crosses the outline an odd number of times. */
function isInside(p: Point, outline: readonly Point[]): boolean {
  let inside = false;
  let previous = outline.at(-1);
  for (const corner of outline) {
    if (
      previous &&
      corner.z > p.z !== previous.z > p.z &&
      p.x < ((previous.x - corner.x) * (p.z - corner.z)) / (previous.z - corner.z) + corner.x
    ) {
      inside = !inside;
    }
    previous = corner;
  }
  return inside;
}

test("heightAt is within 5 cm of the ground and roads that are drawn", () => {
  const drawn = [find("ground"), find("hill-road"), find("flat-street")];
  for (const x of [-97, -60, -31, -2, 0, 2, 44, 97]) {
    for (let z = -97; z < 100; z += 7) {
      const ray = new THREE.Raycaster(new THREE.Vector3(x, 500, z), new THREE.Vector3(0, -1, 0));
      const hit = ray.intersectObjects(drawn)[0];
      if (!hit) throw new Error(`nothing drawn at ${x}, ${z}`);
      expect(Math.abs(hit.point.y - world.heightAt(x, z)), `at ${x}, ${z}`).toBeLessThan(0.05);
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

test("the two roads share a junction point", () => {
  const [first, second] = world.roads;
  const shared = first?.points.filter((a) => second?.points.some((b) => a.x === b.x && a.z === b.z));
  expect(shared).toEqual([{ x: 0, z: 0 }]);
});

test("nobody starts inside a building, and every landmark can be reached", () => {
  // Proves that the check itself works: the centre of the church is inside it.
  expect(world.colliders.some((c) => isInside({ x: 14, z: -90 }, c.footprint))).toBe(true);
  for (const place of [...world.spawnPoints, ...world.landmarks]) {
    const blocked = world.colliders.some((c) => isInside(place, c.footprint));
    expect(blocked, place.id).toBe(false);
  }
});

test("spawn points are inside the bounds and on a road", () => {
  for (const { x, z } of world.spawnPoints) {
    expect(x > world.bounds.minX && x < world.bounds.maxX).toBe(true);
    expect(z > world.bounds.minZ && z < world.bounds.maxZ).toBe(true);
    expect(world.surfaceAt(x, z)).not.toBe("grass");
  }
});

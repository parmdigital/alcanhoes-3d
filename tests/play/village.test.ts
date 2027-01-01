import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Collider, Point, World } from "../../src/contracts/world";
import { CLEARANCE, createFollowCamera } from "../../src/play/camera";
import { createWalker, PERSON } from "../../src/play/walk";
import { readTerrain } from "../../src/world/terrain";
import { createVillage } from "../../src/world/village";

// The movement and the camera in the real village, with its irregular buildings.
const load = (name: string) => JSON.parse(readFileSync(`public/data/${name}.json`, "utf8"));
const village = createVillage(
  { roads: load("roads"), buildings: load("buildings"), walls: load("walls"), trees: load("trees") },
  readTerrain(new Uint8Array(readFileSync("public/data/terrain.bin")).buffer),
);

/** Distance to the building, negative inside. Written again here so that it can catch mistakes. */
function gap({ footprint }: Collider, p: Point): number {
  let nearest = Infinity;
  let inside = false;
  footprint.forEach((a, i) => {
    const b = footprint[(i + 1) % footprint.length]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const ux = (b.x - a.x) / length;
    const uz = (b.z - a.z) / length;
    const t = Math.min(length, Math.max(0, (p.x - a.x) * ux + (p.z - a.z) * uz));
    nearest = Math.min(nearest, Math.hypot(a.x + ux * t - p.x, a.z + uz * t - p.z));
    if (a.z > p.z !== b.z > p.z && p.x < a.x + ((b.x - a.x) * (p.z - a.z)) / (b.z - a.z)) inside = !inside;
  });
  return inside ? -nearest : nearest;
}

const boxes = new Map(
  village.colliders.map((c) => {
    const xs = c.footprint.map((p) => p.x);
    const zs = c.footprint.map((p) => p.z);
    return [c, { x1: Math.min(...xs), x2: Math.max(...xs), z1: Math.min(...zs), z2: Math.max(...zs) }];
  }),
);

/** Looks at the box around the building first, to keep the tests fast. */
function isCloser(c: Collider, p: Point, metres: number): boolean {
  const { x1, x2, z1, z2 } = boxes.get(c)!;
  if (p.x < x1 - metres || p.x > x2 + metres || p.z < z1 - metres || p.z > z2 + metres) return false;
  return gap(c, p) < metres;
}

/** Trunks are small and all alike, so some of them are enough. */
const isTree = ({ id }: Collider): boolean => id.startsWith("t");
const trunks = village.colliders.filter(isTree).filter((_, i) => i % 12 === 0);
const buildings = village.colliders.filter((c) => !isTree(c));

/** Only the buildings close to a place, to keep the tests fast. */
function around(p: Point, distance: number): World {
  return { ...village, colliders: village.colliders.filter((c) => isCloser(c, p, distance)) };
}

/** Free places at 1.5 m from each side of a building, with the heading towards it. */
function approaches({ footprint }: Collider, solid = village.colliders): (Point & { heading: number })[] {
  const { minX, maxX, minZ, maxZ } = village.bounds;
  return footprint.flatMap((a, i) => {
    const b = footprint[(i + 1) % footprint.length]!;
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    return [1, -1].flatMap((side) => {
      const x = (-side * (b.z - a.z)) / length;
      const z = (side * (b.x - a.x)) / length;
      const p = { x: (a.x + b.x) / 2 + x * 1.5, z: (a.z + b.z) / 2 + z * 1.5 };
      if (p.x < minX + 1 || p.x > maxX - 1 || p.z < minZ + 1 || p.z > maxZ - 1) return [];
      if (solid.some((c) => isCloser(c, p, PERSON.radius + 0.01))) return [];
      return [{ ...p, heading: Math.atan2(-x, z) }];
    });
  });
}

test("running at any of the buildings ends at its wall", () => {
  const entered: string[] = [];
  const notReached: string[] = [];
  let tested = 0;
  for (const building of [...buildings, ...trunks]) {
    // A tree in front of a house may stop a person first.
    const solid = isTree(building) ? village.colliders : buildings;
    const starts = approaches(building, solid);
    if (starts.length > 0) tested++;
    let touched = false;
    for (const start of starts) {
      const world = { ...village, colliders: solid.filter((c) => isCloser(c, start, 8)) };
      const walker = createWalker(world, start);
      let p: Point = start;
      for (let frame = 0; frame < 60; frame++) {
        p = walker.update(1 / 60, { forward: 1, right: 0, run: true }, start.heading);
        if (world.colliders.some((c) => gap(c, p) < PERSON.radius - 0.01)) entered.push(building.id);
        if (gap(building, p) < PERSON.radius + 0.1) touched = true;
      }
    }
    if (starts.length > 0 && !touched) notReached.push(building.id);
  }
  expect(entered).toEqual([]);
  expect(notReached).toEqual([]);
  // The others are closed in by their neighbours, or are on the edge of the area.
  expect(buildings).toHaveLength(762);
  expect(tested).toBe(827); // 95 of them are trunks
});

test("the camera is never in a building, with the back to any wall", () => {
  const problems: string[] = [];
  for (const building of [...buildings, ...trunks]) {
    for (const start of approaches(building)) {
      const person = { x: start.x, z: start.z, y: village.heightAt(start.x, start.z) };
      const world = around(start, 8);
      for (const turn of [0, 0.7, 2.4, Math.PI, -2.4, -0.7]) {
        for (const pitch of [0, 0.5]) {
          const look = { heading: start.heading + turn, pitch };
          const view = createFollowCamera(world).update(1 / 60, person, look);
          for (const c of world.colliders) {
            const beside = view.y - CLEARANCE < c.top;
            if (beside && gap(c, view) < CLEARANCE - 0.01) problems.push(`${building.id} ${turn} ${pitch}`);
          }
        }
      }
    }
  }
  expect(problems).toEqual([]);
});

test("from the start the player can walk away", () => {
  const start = village.spawnPoints[0]!;
  const walker = createWalker(village, start);
  let walked = 0;
  for (let i = 0; i < 120; i++) {
    walked = walker.update(1 / 60, { forward: 1, right: 0, run: false }, start.heading).walked;
  }
  expect(walked).toBeCloseTo(3, 1);
});

test("on all streets the camera stays above the ground, and the feet on it", () => {
  const problems: string[] = [];
  let metres = 0;
  for (const road of village.roads) {
    road.points.slice(1).forEach((b, i) => {
      const a = road.points[i]!;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const heading = Math.atan2(b.x - a.x, a.z - b.z);
      for (let d = 0; d < length; d += 2) {
        const p = { x: a.x + ((b.x - a.x) * d) / length, z: a.z + ((b.z - a.z) * d) / length };
        metres += 2;
        const world = around(p, 8);
        const person = createWalker(world, { ...p, heading }).update(
          0.1,
          { forward: 1, right: 0, run: true },
          heading,
        );
        if (person.y !== village.heightAt(person.x, person.z)) problems.push(`feet ${p.x}, ${p.z}`);
        for (let turn = 0; turn < 6; turn += 0.8) {
          for (const pitch of [-0.3, 0, 0.5]) {
            const view = createFollowCamera(world).update(1 / 60, person, { heading: heading + turn, pitch });
            const above = view.y - village.heightAt(view.x, view.z);
            if (above < CLEARANCE - 0.01) problems.push(`camera ${above} at ${view.x}, ${view.z}`);
          }
        }
      }
    });
  }
  expect(problems).toEqual([]);
  expect(metres).toBeGreaterThan(2000);
});

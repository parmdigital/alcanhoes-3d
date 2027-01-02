import { readFileSync } from "node:fs";
import * as THREE from "three";
import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { CHURCH, churchColliders, drawChurch } from "../../src/world/church";
import { distanceToSegment } from "../../src/world/roads";
import { readTerrain } from "../../src/world/terrain";
import { isInside } from "../../src/world/walls";

const { heightAt } = readTerrain(new Uint8Array(readFileSync("public/data/terrain.bin")).buffer);
const church = drawChurch();
const colliders = churchColliders();
const position = church.geometry.getAttribute("position");
/** The same triangles, seen from both sides, to notice when a back is in view. */
const bothSides = new THREE.Mesh(church.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
bothSides.geometry.clearGroups(); // after this, only the shape is tested

const isSolid = (p: Point): boolean => colliders.some(({ footprint }) => isInside(p, footprint));
const metresToWall = (p: Point): number =>
  Math.min(...colliders.flatMap(({ footprint }) => footprint.map((a, i) => distanceToSegment(p, a, footprint[(i + 1) % footprint.length]!))));

// Every ninth of 329 places on a grid of 1 m, read from the DGT LiDAR (MDS 50 cm, June 2024): x, z and altitude.
const MEASURED: readonly (readonly [x: number, z: number, altitude: number])[] = [
  [-28.75, -13.25, 73.15], [-26.25, -18.75, 69.55], [-29.25, -9.25, 71.21], [-26.25, -14.75, 71.14],
  [-28.75, -6.25, 77.45], [-26.25, -11.75, 72.85], [-23.75, -17.25, 69.77], [-26.25, -8.25, 70.45],
  [-24.25, -12.25, 72.54], [-22.25, -14.75, 70.51], [-20.75, -17.25, 69.46], [-22.75, -8.75, 71.41],
  [-20.75, -12.25, 71.75], [-19.25, -14.75, 70.17], [-21.75, -6.25, 70.24], [-19.25, -10.75, 72.58],
  [-17.75, -13.25, 70.57], [-19.75, -4.75, 67.54], [-17.75, -9.25, 72.98], [-15.75, -11.75, 71.05],
  [-13.75, -16.25, 64.61], [-15.75, -7.75, 72.29], [-14.25, -10.25, 71.77], [-11.25, -16.75, 68.76],
  [-13.75, -8.25, 73.07], [-11.25, -13.75, 69.7], [-13.75, -4.75, 70.69], [-10.75, -11.25, 70.55],
  [-8.25, -17.25, 65.38], [-10.75, -8.25, 72.51], [-7.75, -14.75, 69.05], [-10.25, -6.25, 72.43],
  [-7.75, -11.75, 70], [-10.25, -2.75, 70.32], [-7.25, -9.25, 71.07], [-5.25, -13.25, 69.31],
  [-7.75, -4.25, 71.67],
];

test("the church is as high as the LiDAR measured it", () => {
  const errors = MEASURED.map(([x, z, altitude]) => {
    const hit = new THREE.Raycaster(new THREE.Vector3(x, 99, z), new THREE.Vector3(0, -1, 0)).intersectObject(bothSides)[0];
    return Math.abs(hit!.point.y - altitude);
  }).sort((a, b) => a - b);
  expect(errors[18]).toBeLessThan(0.2);
  expect(errors[27]).toBeLessThan(0.35); // the rest is right at an edge, or where the LiDAR saw the ground beside it
});

test("nobody can look into the church: there is no gap, and no wall is turned the wrong way", () => {
  const wrong: string[] = [];
  const middle = new THREE.Vector3(-17, 0, -9);
  let hits = 0;
  for (let n = 0; n < 32; n++) {
    const angle = (n / 32) * 2 * Math.PI;
    for (const [metres, eyeY] of [[19, 66], [30, 68], [24, 85]] as const) {
      const eye = new THREE.Vector3(middle.x + metres * Math.sin(angle), eyeY, middle.z + metres * Math.cos(angle));
      for (const side of [-9, -4, 0, 5, 11]) {
        for (const y of [64.9, 67, 70.5, 74.5]) {
          const to = new THREE.Vector3(middle.x + side * Math.cos(angle), y, middle.z - side * Math.sin(angle));
          const ray = new THREE.Raycaster(eye, to.sub(eye).normalize());
          const hit = ray.intersectObject(bothSides)[0];
          if (!hit) continue;
          hits++;
          if (hit.face!.normal.dot(ray.ray.direction) > 1e-6) {
            wrong.push(hit.point.toArray().map((v) => v.toFixed(2)).join(" "));
          }
        }
      }
    }
  }
  expect(wrong).toEqual([]);
  expect(hits).toBeGreaterThan(1000);
});

test("no wall ends above the ground", () => {
  for (const { id, footprint, bottom, top } of colliders) {
    for (const { x, z } of footprint) expect(heightAt(x, z) - bottom, `${id} at ${x}, ${z}`).toBeGreaterThan(0.1);
    expect(top).toBeGreaterThan(73);
  }
  church.geometry.computeBoundingBox();
  expect(church.geometry.boundingBox!.min.y).toBeCloseTo(colliders[0]!.bottom);
});

test("a person does not walk through stones: low down, little sticks out of what is solid", () => {
  let lowest = 0;
  for (let i = 0; i < position.count; i++) {
    const p = { x: position.getX(i), z: position.getZ(i) };
    if (position.getY(i) > heightAt(p.x, p.z) + 2 || isSolid(p)) continue;
    lowest = Math.max(lowest, metresToWall(p));
  }
  expect(lowest).toBeLessThan(0.3);
  expect(lowest).toBeGreaterThan(0.05); // such as the foot of the tower
});

test("the name belongs to a place in front of the door, where a person can stand", () => {
  expect(CHURCH.name).toBe("Igreja de Santa Marta");
  expect(isSolid(CHURCH)).toBe(false);
  expect(metresToWall(CHURCH)).toBeGreaterThan(1);
  expect(metresToWall(CHURCH)).toBeLessThan(3);
});

test("it is light to draw", () => {
  expect(position.count / 3).toBeLessThan(10_000);
  expect(position.count / 3).toBeGreaterThan(3000);
  expect(drawChurch().geometry.groups).toHaveLength(2); // one draw call each
});

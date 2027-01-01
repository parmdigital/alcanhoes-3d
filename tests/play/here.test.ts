import * as THREE from "three";
import { expect, test } from "vitest";
import { createHereArrow } from "../../src/play/here";

/** The corners of the blue arrow on a screen of 2 by 2, seen from straight above with north up. */
function onScreen(heading: number, distance: number): THREE.Vector3[] {
  const arrow = createHereArrow();
  arrow.show({ x: 30, y: 60, z: -20, heading }, distance);
  const camera = new THREE.PerspectiveCamera(60);
  camera.up.set(0, 0, -1);
  camera.position.set(30, 60 + distance, -20);
  camera.lookAt(30, 60, -20);
  camera.updateMatrixWorld();
  arrow.object.updateMatrixWorld(true);
  const mesh = arrow.object.children[1] as THREE.Mesh;
  const corners = mesh.geometry.getAttribute("position");
  return Array.from({ length: corners.count }, (_, i) =>
    new THREE.Vector3().fromBufferAttribute(corners, i).applyMatrix4(mesh.matrixWorld).project(camera),
  );
}
const furthest = (corners: THREE.Vector3[]) =>
  corners.reduce((a, b) => (Math.hypot(b.x, b.y) > Math.hypot(a.x, a.y) + 1e-9 ? b : a));

test("the arrow points where the player looks", () => {
  const tip = (heading: number) => onScreen(heading, 100)[0]!;
  expect(tip(0).y).toBeGreaterThan(0.05); // north is up
  expect(tip(0).x).toBeCloseTo(0);
  expect(tip(Math.PI / 2).x).toBeGreaterThan(0.05); // east is right
  expect(tip(Math.PI / 2).y).toBeCloseTo(0);
});

test("it is equally large at any distance", () => {
  const size = (distance: number) => furthest(onScreen(0.5, distance)).length();
  const near = furthest(onScreen(0.5, 25));
  const far = furthest(onScreen(0.5, 600));
  expect(far.x).toBeCloseTo(near.x);
  expect(far.y).toBeCloseTo(near.y);
  expect(size(600)).toBeGreaterThan(0);
});

test("no roof hides it, and the white edge is below the blue arrow", () => {
  const [edge, arrow] = createHereArrow().object.children as THREE.Mesh[];
  for (const mesh of [edge!, arrow!]) expect((mesh.material as THREE.Material).depthTest).toBe(false);
  expect(arrow!.renderOrder).toBeGreaterThan(edge!.renderOrder);
});

import * as THREE from "three";
import { expect, test } from "vitest";
import { createScene } from "../src/scene";

test("the cube rests on flat ground", () => {
  const { scene, cube } = createScene();
  scene.updateMatrixWorld(true);

  const ground = scene.getObjectByName("ground");
  if (!ground) throw new Error("the scene has no ground");
  const groundBox = new THREE.Box3().setFromObject(ground);
  const cubeBox = new THREE.Box3().setFromObject(cube);

  expect(groundBox.max.y - groundBox.min.y).toBeCloseTo(0);
  expect(cubeBox.min.y).toBeCloseTo(groundBox.max.y);
});

test("the scene has light", () => {
  const { scene } = createScene();
  const lights = scene.children.filter((child) => child instanceof THREE.Light);

  expect(lights.length).toBeGreaterThan(0);
});

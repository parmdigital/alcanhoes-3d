import * as THREE from "three";
import { expect, test } from "vitest";
import { createBlob, layOnGround, receiveShadows } from "../../src/play/blob";
import { createCarModel } from "../../src/play/car-model";
import { createCharacter } from "../../src/play/character";

test("the spot lies along a slope in any direction that the person looks", () => {
  const heightAt = (x: number, z: number): number => 0.2 * x - 0.1 * z;
  const up = new THREE.Vector3(-0.2, 1, 0.1).normalize();
  for (const heading of [0, 1, 2.5, 4, 6]) {
    const model = new THREE.Group();
    const blob = createBlob(1, 1);
    model.add(blob);
    model.rotation.y = -heading;
    layOnGround(blob, { x: 5, z: 8, heading }, heightAt);
    model.updateMatrixWorld(true);
    const side = new THREE.Vector3(0, 1, 0).transformDirection(blob.matrixWorld);
    expect(side.angleTo(up)).toBeLessThan(0.02);
  }
});

test("the person and the car have a spot, take shadows and give none", () => {
  for (const { object } of [createCharacter(() => 0), createCarModel()]) {
    let spots = 0;
    object.traverse((part) => {
      if (part.name === "blob") spots++;
      else expect(part.receiveShadow).toBe(true);
      expect(part.castShadow).toBe(false);
    });
    expect(spots).toBe(1);
  }
});

test("all parts of a model take shadows", () => {
  const model = new THREE.Group().add(new THREE.Group().add(new THREE.Mesh()));
  receiveShadows(model);
  expect(model.children[0]!.children[0]!.receiveShadow).toBe(true);
});

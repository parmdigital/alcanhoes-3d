import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { World } from "../contracts/world";
import { createBlob, layOnGround, receiveShadows } from "./blob";
import { colored } from "./colored";
import type { WalkState } from "./walk";

const HIP_HEIGHT = 0.85;
const SHOULDER_HEIGHT = 1.4;
const METRES_PER_CYCLE = 1.5; // one step with each leg
const SWING = 0.6; // radians

/** The colours of a person, and their size compared to the player. */
export interface Look {
  readonly shirt: number;
  readonly trousers: number;
  readonly skin: number;
  readonly cap: number;
  readonly size: number;
}
const PLAYER: Look = { shirt: 0x2f6f9f, trousers: 0x3a3a44, skin: 0xc98f6b, cap: 0x3a3a44, size: 1 };

/** A simple stand-in made of basic shapes, 1.8 m tall and facing north. */
export function createCharacter(
  heightAt: World["heightAt"],
  look = PLAYER,
): { object: THREE.Object3D; show(state: WalkState): void } {
  const { shirt, trousers, skin } = look;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true });
  const body = new THREE.Mesh(
    mergeGeometries([
      colored(new THREE.BoxGeometry(0.42, 0.6, 0.24).translate(0, 1.15, 0), shirt),
      colored(new THREE.SphereGeometry(0.16, 16, 12).translate(0, 1.64, 0), skin),
      // Shows which way the person faces.
      colored(new THREE.BoxGeometry(0.2, 0.04, 0.2).translate(0, 1.7, -0.16), look.cap),
    ]),
    material,
  );

  const limb = (width: number, length: number, color: number, x: number, joint: number) => {
    // It hangs from its joint, so that turning it swings it like a leg or an arm.
    const shape = new THREE.BoxGeometry(width, length, width).translate(0, -length / 2, 0);
    const mesh = new THREE.Mesh(colored(shape, color), material);
    mesh.position.set(x, joint, 0);
    return mesh;
  };
  const leftLeg = limb(0.16, HIP_HEIGHT, trousers, -0.11, HIP_HEIGHT);
  const rightLeg = limb(0.16, HIP_HEIGHT, trousers, 0.11, HIP_HEIGHT);
  const leftArm = limb(0.11, 0.62, shirt, -0.28, SHOULDER_HEIGHT);
  const rightArm = limb(0.11, 0.62, shirt, 0.28, SHOULDER_HEIGHT);

  const object = new THREE.Group();
  object.scale.setScalar(look.size);
  object.add(body, leftLeg, rightLeg, leftArm, rightArm);
  receiveShadows(object);
  const blob = createBlob(1, 0.9);
  object.add(blob);

  let lastWalked = 0;
  let swing = 0;
  return {
    object,
    show(state) {
      object.position.set(state.x, state.y, state.z);
      object.rotation.y = -state.heading; // three.js turns the other way round
      layOnGround(blob, state, heightAt);
      // Ease the legs in and out, so that stopping does not leave one in the air.
      const target = state.walked > lastWalked ? SWING : 0;
      lastWalked = state.walked;
      swing += (target - swing) * 0.2;
      const angle = Math.sin((state.walked / METRES_PER_CYCLE) * 2 * Math.PI) * swing;
      leftLeg.rotation.x = rightArm.rotation.x = angle;
      rightLeg.rotation.x = leftArm.rotation.x = -angle;
    },
  };
}

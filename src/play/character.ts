import * as THREE from "three";
import type { World } from "../contracts/world";
import { createBlob, layOnGround, receiveShadows } from "./blob";
import type { WalkState } from "./walk";

const HIP_HEIGHT = 0.85;
const SHOULDER_HEIGHT = 1.4;
const METRES_PER_CYCLE = 1.5; // one step with each leg
const SWING = 0.6; // radians

/** A simple stand-in made of basic shapes, 1.8 m tall and facing north. */
export function createCharacter(heightAt: World["heightAt"]): { object: THREE.Object3D; show(state: WalkState): void } {
  const shirt = new THREE.MeshStandardMaterial({ color: 0x2f6f9f });
  const trousers = new THREE.MeshStandardMaterial({ color: 0x3a3a44 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xc98f6b });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.24), shirt);
  body.position.y = 1.15;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), skin);
  head.position.y = 1.64;
  // Shows which way the person faces.
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.04, 0.2), trousers);
  cap.position.set(0, 1.7, -0.16);

  const leftLeg = limb(0.16, HIP_HEIGHT, trousers, -0.11, HIP_HEIGHT);
  const rightLeg = limb(0.16, HIP_HEIGHT, trousers, 0.11, HIP_HEIGHT);
  const leftArm = limb(0.11, 0.62, shirt, -0.28, SHOULDER_HEIGHT);
  const rightArm = limb(0.11, 0.62, shirt, 0.28, SHOULDER_HEIGHT);

  const object = new THREE.Group();
  object.add(body, head, cap, leftLeg, rightLeg, leftArm, rightArm);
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

/** A box that hangs from a joint, so that turning it swings it like a leg or an arm. */
function limb(
  width: number,
  length: number,
  material: THREE.Material,
  x: number,
  jointHeight: number,
): THREE.Object3D {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, length, width), material);
  mesh.position.y = -length / 2;
  const joint = new THREE.Group();
  joint.position.set(x, jointHeight, 0);
  joint.add(mesh);
  return joint;
}

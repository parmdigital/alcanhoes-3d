import * as THREE from "three";
import type { CarState } from "./car";

/** Half the length of the arrow, in parts of the distance of the camera. */
const SIZE = 0.035;
const OUTLINE = 1.4;
// The same arrow as on the minimap: to the front and to the right.
const CORNERS = [[1, 0], [-1, 0.75], [-0.55, 0], [-1, -0.75]] as const;

/**
 * An arrow for the view from above, which shows where the player is and looks. It is equally large
 * at any distance, and no roof hides it.
 */
export function createHereArrow(): {
  object: THREE.Object3D;
  show(place: Pick<CarState, "x" | "y" | "z" | "heading">, distance: number): void;
} {
  const object = new THREE.Group();
  object.add(arrow(0xffffff, OUTLINE, 10), arrow(0x1f5fbf, 1, 11));
  return {
    object,
    show({ x, y, z, heading }, distance) {
      object.position.set(x, y, z);
      object.rotation.y = -heading; // three.js turns the other way round
      object.scale.setScalar(distance * SIZE);
    },
  };
}

function arrow(color: number, scale: number, order: number): THREE.Mesh {
  const middle = -0.3; // the outline is equally wide at the front and at the back
  const at = CORNERS.map(([front, right]) => [
    right * scale,
    0,
    -(middle + (front - middle) * scale),
  ]);
  const geometry = new THREE.BufferGeometry();
  const positions = [at[0]!, at[3]!, at[2]!, at[0]!, at[2]!, at[1]!].flat();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  const material = new THREE.MeshBasicMaterial({
    color,
    depthTest: false,
    fog: false, // always clear, however far away
    transparent: true, // drawn after the village
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.renderOrder = order;
  return mesh;
}

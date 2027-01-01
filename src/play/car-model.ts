import * as THREE from "three";
import type { CarState } from "./car";
import { createBlob, receiveShadows } from "./blob";
import { CAR } from "./car-body";

const WHEEL = 0.3; // radius
const FLOOR = 0.25; // above the ground
const BELT = 0.8; // where the windows start
/** The bodywork ends before the walls that it collides with, so that it never goes into them. */
const BODY_WIDTH = CAR.width - 0.06;
const BODY_LENGTH = CAR.length - 0.1;
const CORNER = 0.28;

/** An invented car made of basic shapes, facing north. */
export function createCarModel(): { object: THREE.Object3D; show(state: CarState): void } {
  const paint = new THREE.MeshStandardMaterial({ color: 0xb5452f, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x25303a, roughness: 0.3 });
  const rubber = new THREE.MeshStandardMaterial({ color: 0x222226 });
  const metal = new THREE.MeshStandardMaterial({ color: 0xc8c8c8 });
  const front = new THREE.MeshStandardMaterial({ color: 0xfff6d8 });
  const back = new THREE.MeshStandardMaterial({ color: 0x8c1d18 });

  const object = new THREE.Group();
  object.rotation.order = "YXZ"; // first the direction, then the slope
  const box = (
    material: THREE.Material,
    [width, height, length]: [number, number, number],
    [x, y, z]: [number, number, number],
  ): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), material);
    mesh.position.set(x, y, z);
    object.add(mesh);
  };

  object.add(new THREE.Mesh(bodywork(), paint), new THREE.Mesh(cabin(0.72, 0, 0.96), glass));
  object.add(new THREE.Mesh(cabin(0.74, 0.93, 1), paint));
  const end = BODY_LENGTH / 2;
  for (const side of [-1, 1]) {
    box(front, [0.28, 0.13, 0.04], [side * 0.36, 0.64, -end]);
    box(back, [0.24, 0.13, 0.04], [side * 0.36, 0.66, end]);
  }
  box(metal, [1, 0.1, 0.05], [0, 0.38, -end]);
  box(metal, [1, 0.1, 0.05], [0, 0.38, end]);

  const wheels = [-1, 1].flatMap((side) =>
    [-1, 1].map((end) => {
      const wheel = createWheel(rubber, metal);
      wheel.position.set(side * (CAR.width / 2 - 0.1), WHEEL, (end * CAR.wheelbase) / 2);
      wheel.rotation.order = "YXZ";
      object.add(wheel);
      return { wheel, steers: end === -1 };
    }),
  );

  receiveShadows(object);
  object.add(createBlob(CAR.width + 0.7, CAR.length + 0.7, 5));

  return {
    object,
    show({ x, y, z, heading, pitch, roll, steer, driven }) {
      object.position.set(x, y, z);
      object.rotation.set(pitch, -heading, roll); // three.js turns the other way round
      for (const { wheel, steers } of wheels) {
        wheel.rotation.set(-driven / WHEEL, steers ? -steer : 0, 0);
      }
    },
  };
}

/** The lower part, with round corners seen from above. */
function bodywork(): THREE.BufferGeometry {
  const x = BODY_WIDTH / 2;
  const z = BODY_LENGTH / 2;
  const shape = new THREE.Shape();
  shape.absarc(x - CORNER, z - CORNER, CORNER, 0, Math.PI / 2, false);
  shape.absarc(-x + CORNER, z - CORNER, CORNER, Math.PI / 2, Math.PI, false);
  shape.absarc(-x + CORNER, -z + CORNER, CORNER, Math.PI, 1.5 * Math.PI, false);
  shape.absarc(x - CORNER, -z + CORNER, CORNER, 1.5 * Math.PI, 2 * Math.PI, false);
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: BELT - FLOOR,
    bevelEnabled: false,
    curveSegments: 4,
  });
  return geometry.rotateX(Math.PI / 2).translate(0, BELT, 0);
}

/** The part above the belt, narrower at the top. Only a slice of it, in parts of its height. */
function cabin(halfWidth: number, from: number, to: number): THREE.BufferGeometry {
  const height = CAR.height - BELT;
  // Metres to the back of the middle: the bonnet is longer than the boot.
  const bottom = { front: -0.95, back: 1.6, half: halfWidth };
  const top = { front: -0.3, back: 1.2, half: halfWidth - 0.14 };
  const at = (t: number): [number, number, number][] => {
    const mix = (a: number, b: number): number => a + (b - a) * t;
    const half = mix(bottom.half, top.half);
    const y = BELT + height * t;
    const front = mix(bottom.front, top.front);
    const back = mix(bottom.back, top.back);
    return [[-half, y, front], [half, y, front], [half, y, back], [-half, y, back]];
  };
  const corners = [...at(from), ...at(to)];
  const faces = [[4, 7, 6, 5], [0, 4, 5, 1], [1, 5, 6, 2], [2, 6, 7, 3], [3, 7, 4, 0]];
  const positions = faces.flatMap(([a, b, c, d]) =>
    [a, b, c, a, c, d].flatMap((i) => corners[i!]!),
  );
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function createWheel(rubber: THREE.Material, metal: THREE.Material): THREE.Object3D {
  const wheel = new THREE.Group();
  const tyre = new THREE.CylinderGeometry(WHEEL, WHEEL, 0.18, 20).rotateZ(Math.PI / 2);
  // Not round, so that you can see it turn.
  const hub = new THREE.BoxGeometry(0.19, 0.26, 0.26);
  wheel.add(new THREE.Mesh(tyre, rubber), new THREE.Mesh(hub, metal));
  return wheel;
}

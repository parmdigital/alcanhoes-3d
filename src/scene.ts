import * as THREE from "three";

/** Placeholder scene that proves 3D works. Task A0.2 replaces it with the mock world. */
export function createScene(): { scene: THREE.Scene; cube: THREE.Mesh } {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfdcf0);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(100, 100),
    new THREE.MeshStandardMaterial({ color: 0x8a9a5b }),
  );
  ground.name = "ground";
  // Planes are created standing up. Lay it flat, because y is up in this game.
  ground.rotation.x = -Math.PI / 2;

  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(2, 2, 2),
    new THREE.MeshStandardMaterial({ color: 0xc65d3b }),
  );
  cube.name = "cube";
  cube.position.y = 1;

  const sun = new THREE.DirectionalLight(0xffffff, 2.5);
  sun.position.set(20, 40, 30);

  scene.add(ground, cube, sun, new THREE.HemisphereLight(0xffffff, 0x8a9a5b, 1));
  return { scene, cube };
}

import * as THREE from "three";
import { createScene } from "./scene";

const { scene, cube } = createScene();

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 500);
camera.position.set(4, 3, 6);
camera.lookAt(cube.position);

const renderer = new THREE.WebGLRenderer({ antialias: true });
document.body.append(renderer.domElement);

function resize(): void {
  // Phones can report a ratio of 3 or more. Above 2 costs speed and is hard to see.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

renderer.setAnimationLoop((timeMs) => {
  cube.rotation.y = timeMs / 2000;
  renderer.render(scene, camera);
});

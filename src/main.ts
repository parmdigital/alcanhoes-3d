import * as THREE from "three";
import { loadMockWorld } from "./world/mock";

const world = await loadMockWorld();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfdcf0);
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(60, 100, 40);
scene.add(world.object, sun, new THREE.HemisphereLight(0xffffff, 0x8a9a5b, 1));

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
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

const centreHeight = world.heightAt(0, 0);

// Circle around the village until task B1.2 brings a real camera.
renderer.setAnimationLoop((timeMs) => {
  const angle = timeMs / 10000;
  camera.position.set(Math.sin(angle) * 110, centreHeight + 60, -20 + Math.cos(angle) * 110);
  camera.lookAt(0, centreHeight, -20);
  renderer.render(scene, camera);
});

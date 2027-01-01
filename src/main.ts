import * as THREE from "three";
import { createCharacter } from "./play/character";
import { listenToKeyboard } from "./play/keyboard";
import { createWalker } from "./play/walk";
import { loadMockWorld } from "./world/mock";

const world = await loadMockWorld();
const start = world.spawnPoints.find((spawn) => spawn.kind === "player");
if (!start) throw new Error("the world has no starting point for the player");

const walker = createWalker(world, start);
const character = createCharacter();
const readKeyboard = listenToKeyboard();

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfdcf0);
const sun = new THREE.DirectionalLight(0xffffff, 2.5);
sun.position.set(60, 100, 40);
scene.add(world.object, character.object, sun, new THREE.HemisphereLight(0xffffff, 0x8a9a5b, 1));

const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
const canvas = renderer.domElement;
document.body.append(canvas);

function resize(): void {
  // Phones can report a ratio of 3 or more. Above 2 costs speed and is hard to see.
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

// A simple camera behind the person. Task B1.2 replaces it with one that avoids walls.
const CAMERA_DISTANCE = 5;
let viewHeading = start.heading;
let viewPitch = 0.3;
canvas.addEventListener("pointerdown", (event) => canvas.setPointerCapture(event.pointerId));
canvas.addEventListener("pointermove", (event) => {
  if (!canvas.hasPointerCapture(event.pointerId)) return;
  viewHeading += event.movementX * 0.005;
  viewPitch = THREE.MathUtils.clamp(viewPitch + event.movementY * 0.005, -0.1, 1.2);
});

let lastTime: number | undefined;
renderer.setAnimationLoop((timeMs) => {
  const seconds = (timeMs - (lastTime ?? timeMs)) / 1000;
  lastTime = timeMs;

  const person = walker.update(seconds, readKeyboard(), viewHeading);
  character.show(person);
  world.update(person.x, person.z);

  const eyes = person.y + 1.5;
  const back = CAMERA_DISTANCE * Math.cos(viewPitch);
  const x = person.x - Math.sin(viewHeading) * back;
  const z = person.z + Math.cos(viewHeading) * back;
  const y = Math.max(eyes + CAMERA_DISTANCE * Math.sin(viewPitch), world.heightAt(x, z) + 0.3);
  camera.position.set(x, y, z);
  camera.lookAt(person.x, eyes, person.z);
  renderer.render(scene, camera);
});

import * as THREE from "three";
import { createFollowCamera } from "./play/camera";
import { createCharacter } from "./play/character";
import { listenToKeyboard } from "./play/keyboard";
import { listenToDrag } from "./play/look";
import { createWalker } from "./play/walk";
import { createStickView, isForStick, listenToStick } from "./ui/touch";
import { loadMockWorld } from "./world/mock";
import { loadVillage } from "./world/village";

// ?world=mock opens the invented world. It has a slope, and the village is flat until A2.1.
const isMock = new URLSearchParams(location.search).get("world") === "mock";
const world = await (isMock ? loadMockWorld() : loadVillage()).catch((error: unknown) => {
  document.querySelector("#message")!.textContent =
    "Não foi possível carregar a vila. Verifica a ligação e recarrega a página.";
  throw error;
});
document.querySelector<HTMLElement>("#credits")!.hidden = isMock;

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

const look = listenToDrag(canvas, start.heading, (event) => isForStick(event, canvas));
const readStick = listenToStick(canvas, createStickView(document.body));
const followCamera = createFollowCamera(world);

let lastTime: number | undefined;
renderer.setAnimationLoop((timeMs) => {
  const seconds = (timeMs - (lastTime ?? timeMs)) / 1000;
  lastTime = timeMs;

  const person = walker.update(seconds, readStick() ?? readKeyboard(), look.heading);
  character.show(person);
  world.update(person.x, person.z);

  const view = followCamera.update(seconds, person, look);
  character.object.visible = view.showPerson;
  camera.position.set(view.x, view.y, view.z);
  camera.lookAt(person.x, view.targetY, person.z);
  renderer.render(scene, camera);
});

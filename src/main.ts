import * as THREE from "three";
import { BIRD_PITCH, createBirdCamera, listenToKey, listenToWheel } from "./play/bird";
import { createFollowCamera } from "./play/camera";
import { createCharacter } from "./play/character";
import { listenToKeyboard } from "./play/keyboard";
import { listenToDrag } from "./play/look";
import { createWalker } from "./play/walk";
import { createStickView, isForStick, listenToStick } from "./ui/touch";
import { loadMockWorld } from "./world/mock";
import { loadVillage } from "./world/village";

// ?world=mock opens the small invented world.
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

const camera = new THREE.PerspectiveCamera(60);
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

let fromAbove = false;
const look = listenToDrag(
  canvas,
  start.heading,
  (event) => fromAbove || isForStick(event, canvas),
);
const birdLook = listenToDrag(
  canvas,
  start.heading,
  (event) => !fromAbove || isForStick(event, canvas),
  1,
  BIRD_PITCH,
);
const readStick = listenToStick(canvas, createStickView(document.body));
const followCamera = createFollowCamera(world);
const birdCamera = createBirdCamera(world);
listenToWheel(canvas, () => fromAbove, birdCamera.zoom);

const STILL = { forward: 0, right: 0, run: false };
let person = walker.update(0, STILL, start.heading);

listenToKey("KeyV", () => {
  fromAbove = !fromAbove;
  if (!fromAbove) return;
  birdCamera.centre(person);
  birdLook.heading = look.heading;
});

/** What is closer than `near` or further than `far` is not drawn. */
function setRange(near: number, far: number): void {
  if (camera.near === near && camera.far === far) return;
  camera.near = near;
  camera.far = far;
  camera.updateProjectionMatrix();
}

let lastTime: number | undefined;
renderer.setAnimationLoop((timeMs) => {
  const seconds = (timeMs - (lastTime ?? timeMs)) / 1000;
  lastTime = timeMs;

  const intent = readStick() ?? readKeyboard();
  person = walker.update(seconds, fromAbove ? STILL : intent, look.heading);
  character.show(person);

  if (fromAbove) {
    const view = birdCamera.update(seconds, intent, birdLook);
    world.update(view.target.x, view.target.z);
    character.object.visible = true;
    // Roads are only 3 cm above the ground. With a small `near` they would flicker from far away.
    setRange(view.distance / 50, 3000);
    camera.position.set(view.x, view.y, view.z);
    camera.lookAt(view.target.x, view.target.y, view.target.z);
  } else {
    const view = followCamera.update(seconds, person, look);
    world.update(person.x, person.z);
    character.object.visible = view.showPerson;
    setRange(0.1, 1000);
    camera.position.set(view.x, view.y, view.z);
    camera.lookAt(person.x, view.targetY, person.z);
  }
  renderer.render(scene, camera);
});

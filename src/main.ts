import * as THREE from "three";
import type { SpawnPoint } from "./contracts/world";
import { hearBell } from "./play/bell";
import { BIRD_PITCH, createBirdCamera, listenToKey, listenToWheel } from "./play/bird";
import { BEHIND_CAR, createFollowCamera } from "./play/camera";
import { createCar, driveIntent, PARKED } from "./play/car";
import { carCollider } from "./play/car-body";
import { createCarModel } from "./play/car-model";
import { createCharacter } from "./play/character";
import { createChase } from "./play/chase";
import { createClock, showHour } from "./play/clock";
import { createDaylight } from "./play/daylight";
import { createDetail, DETAILS } from "./play/detail";
import { createHereArrow } from "./play/here";
import { listenToKeyboard } from "./play/keyboard";
import { LOOKS } from "./play/looks";
import { listenToDrag } from "./play/look";
import { createPeople } from "./play/people";
import { listenToPinch } from "./play/pinch";
import type { Quality } from "./play/quality";
import { canEnter, placeToLeave } from "./play/ride";
import { createShadows } from "./play/shadows";
import { findLoop, LOOPS } from "./play/loop";
import { createSound } from "./play/sound";
import { createFootsteps } from "./play/steps";
import { findStroll, STROLLS } from "./play/strolls";
import { createTraffic } from "./play/traffic";
import { createWalker } from "./play/walk";
import { createCarButton } from "./ui/car-button";
import { createHomeButton } from "./ui/home-button";
import { createMinimap } from "./ui/minimap";
import { createPerfPanel } from "./ui/perf-panel";
import type { Mark } from "./ui/minimap-draw";
import { createSoundButton } from "./ui/sound-button";
import { createTimeButton } from "./ui/time-button";
import { createStickView, isForStick, listenToStick } from "./ui/touch";
import { createViewButton } from "./ui/view-button";
import { loadMockWorld } from "./world/mock";
import { loadVillage } from "./world/village";

// ?world=mock opens the small invented world. ?perf shows the meter, for phones without a P key.
// ?quality=low, medium or high keeps one level. Without it, the game chooses.
// ?shadows=off leaves the shadows of the sun out, to compare the frame rate.
// ?traffic=off leaves the other cars out, and ?people=off the people.
const options = new URLSearchParams(location.search);
const isMock = options.get("world") === "mock";
const world = await (isMock ? loadMockWorld() : loadVillage()).catch((error: unknown) => {
  document.querySelector("#message")!.textContent =
    "Não foi possível carregar a vila. Verifica a ligação e recarrega a página.";
  throw error;
});
document.querySelector<HTMLElement>("#credits")!.hidden = isMock;

const home = startingPoint("player");
const carHome = startingPoint("car");
const METRES_AWAY = 10;

function startingPoint(kind: SpawnPoint["kind"]): SpawnPoint {
  const place = world.spawnPoints.find((spawn) => spawn.kind === kind);
  if (!place) throw new Error(`the world has no starting point for the ${kind}`);
  return place;
}

const hasTraffic = !isMock && options.get("traffic") !== "off";
const loops = hasTraffic ? LOOPS.flatMap((through) => findLoop(world, through) ?? []) : [];
const traffic = createTraffic(world, loops);
const PAINTS = [0xe4e1d8, 0x3f6079, 0x4d6650, 0xb59a6a];
const trafficModels = traffic.colliders.map((_, i) => createCarModel(PAINTS[i % PAINTS.length]));

const hasPeople = !isMock && options.get("people") !== "off";
const strolls = (hasPeople ? STROLLS : [])
  .map((ends) => findStroll(world, ends))
  .filter((line) => line !== undefined);
const people = createPeople(world, strolls);
const peopleModels = people.places.map((_, i) => createCharacter(world.heightAt, LOOKS[i % LOOKS.length]));
/** What moves and is solid for the player, on foot and in the car. */
const moving = () => [...traffic.colliders, ...people.colliders];

const car = createCar(world, carHome, moving, () => people.places);
const carModel = createCarModel();
let carState = car.update(0, PARKED);
/** For a person on foot, the car is as solid as a building. */
const onFoot = { ...world, colliders: [...world.colliders, carCollider(carState)] };
const walker = createWalker(onFoot, home, moving);
const character = createCharacter(world.heightAt);
const keyboard = listenToKeyboard();

const scene = new THREE.Scene();
const clock = createClock();
const daylight = createDaylight();
scene.fog = daylight.fog;
const hereArrow = createHereArrow();
scene.add(world.object, character.object, carModel.object, hereArrow.object);
scene.add(daylight.object);
for (const model of [...trafficModels, ...peopleModels]) scene.add(model.object);
const shadows = options.get("shadows") === "off" ? undefined : createShadows(daylight.sun);

const camera = new THREE.PerspectiveCamera(60);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.shadowMap.enabled = shadows !== undefined;
const canvas = renderer.domElement;
document.body.append(canvas);

const detail = createDetail((quality) => {
  renderer.setPixelRatio(pixelRatio(quality));
  shadows?.setDetail(DETAILS[quality].shadows);
}, options.get("quality"));

function pixelRatio(quality: Quality): number {
  return Math.min(window.devicePixelRatio, DETAILS[quality].pixelRatio);
}
function resize(): void {
  renderer.setPixelRatio(pixelRatio(detail.quality));
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

let fromAbove = false;
const birdCamera = createBirdCamera(world);
listenToWheel(canvas, () => fromAbove, birdCamera.zoom);
const isPinching = listenToPinch(canvas, () => fromAbove, birdCamera.zoom);
const look = listenToDrag(
  canvas,
  home.heading,
  (event) => fromAbove || isForStick(event, canvas),
);
const birdLook = listenToDrag(
  canvas,
  home.heading,
  (event) => !fromAbove || isForStick(event, canvas),
  1,
  BIRD_PITCH,
  isPinching,
);
const readStick = listenToStick(canvas, createStickView(document.body), isPinching);
const followCamera = createFollowCamera(onFoot);
const carCamera = createFollowCamera(world, BEHIND_CAR);
const chase = createChase();

const STILL = { forward: 0, right: 0, run: false };
let person = walker.update(0, STILL, home.heading);
let driving = false;

function enterOrLeave(): void {
  if (fromAbove) return;
  if (!driving) {
    driving = canEnter(carState, person);
    return;
  }
  const place = findDoor();
  if (!place) return;
  driving = false;
  onFoot.colliders = [...world.colliders, carCollider(carState)];
  walker.placeAt({ ...place, heading: carState.heading });
}

/** Where the player can stand after getting out, also with other cars and people around. */
function findDoor() {
  return placeToLeave({ ...world, colliders: [...world.colliders, ...moving()] }, carState);
}

/** For a player who is lost: back to where the game started, with the car as it was then. */
function goHome(): void {
  if (fromAbove) switchView();
  driving = false;
  car.placeAt(carHome);
  carState = car.update(0, PARKED);
  onFoot.colliders = [...world.colliders, carCollider(carState)];
  walker.placeAt(home);
  look.heading = home.heading;
}
listenToKey("KeyE", enterOrLeave);
const hasKeyboard = window.matchMedia("(pointer: fine)").matches;
const carButton = createCarButton(document.body, enterOrLeave, hasKeyboard ? "E" : undefined);
carButton.element.id = "car-button";

// Their places on the screen are in index.html.
const minimap = createMinimap(document.body, world);
minimap.element.id = "minimap";
const viewButton = createViewButton(document.body, switchView);
viewButton.element.id = "view-button";
viewButton.element.title = "Tecla V";
const timeButton = createTimeButton(document.body, clock.jump);
timeButton.element.id = "time-button";
timeButton.element.title = "Tecla T";
listenToKey("KeyT", clock.jump);
const sound = createSound(new AudioContext());
/** The church. The small invented world has none, and there the bell is at the centre. */
const tower = world.landmarks.find(({ id }) => id === "igreja-santa-marta") ?? { x: 0, z: 0 };
const footsteps = createFootsteps();
const soundButton = createSoundButton(document.body, toggleSound);
soundButton.element.id = "sound-button";
soundButton.element.title = "Tecla M";
soundButton.show(sound.isOn);
function toggleSound(): void {
  sound.toggle();
  soundButton.show(sound.isOn);
}
listenToKey("KeyM", toggleSound);
const homeButton = createHomeButton(document.body, goHome);
homeButton.element.id = "home-button";
const perfPanel = createPerfPanel(document.body);
perfPanel.element.id = "perf";

function switchView(): void {
  fromAbove = !fromAbove;
  viewButton.setOpen(fromAbove);
  if (!fromAbove) return;
  birdCamera.centre(driving ? carState : person);
  birdLook.heading = look.heading;
}
listenToKey("KeyV", switchView);

let perfVisible = options.has("perf");
perfPanel.setVisible(perfVisible);
listenToKey("KeyP", () => {
  perfVisible = !perfVisible;
  perfPanel.setVisible(perfVisible);
});

/** What is closer than `near` or further than `far` is not drawn. */
function setRange(near: number, far: number): void {
  if (camera.near === near && camera.far === far) return;
  camera.near = near;
  camera.far = far;
  camera.updateProjectionMatrix();
}

function showCarButton(): void {
  const canLeave = driving && findDoor() !== undefined;
  const action = canLeave ? "leave" : !driving && canEnter(carState, person) ? "enter" : undefined;
  carButton.show(fromAbove ? undefined : action);
}

/** The button to go back is in the way until the player or the car has left. */
function isAway(): boolean {
  const places = [
    [driving ? carState : person, home],
    [carState, carHome],
  ] as const;
  return places.some(([a, b]) => Math.hypot(a.x - b.x, a.z - b.z) > METRES_AWAY);
}

let lastTime: number | undefined;
renderer.setAnimationLoop((timeMs) => {
  const seconds = (timeMs - (lastTime ?? timeMs)) / 1000;
  lastTime = timeMs;
  detail.frame(seconds * 1000);

  clock.update(seconds);
  timeButton.show(showHour(clock.hour), clock.next.name);

  const intent = readStick() ?? keyboard.walk();
  const isActive = !fromAbove;
  const drive = driving && isActive ? driveIntent(intent, keyboard.isHeld("Space")) : PARKED;
  carState = car.update(seconds, drive);
  carModel.show(carState);
  if (!driving) {
    person = walker.update(seconds, isActive ? intent : STILL, look.heading);
    character.show(person);
  }
  const player = { car: carState, ...(!driving && { person }) };
  for (const [i, other] of people.update({ seconds, ...player }).entries()) peopleModels[i]!.show(other);
  const others = traffic.update({ seconds, seesAll: fromAbove, ...player });
  for (const [i, other] of others.entries()) trafficModels[i]!.show(other);
  sound.frame({
    seconds,
    hour: clock.hour,
    step: footsteps.frame(person.walked, world.surfaceAt(person.x, person.z)),
    carSpeed: driving && isActive ? carState.speed : undefined,
    bell: hearBell(tower, driving ? carState : person, (fromAbove ? birdLook : look).heading),
  });
  showCarButton();
  homeButton.setVisible(isAway());
  hereArrow.object.visible = fromAbove;

  if (fromAbove) {
    const view = birdCamera.update(seconds, intent, birdLook);
    world.update(view.target.x, view.target.z);
    hereArrow.show(driving ? carState : person, view.distance);
    character.object.visible = !driving;
    // Roads are only 3 cm above the ground. With a small `near` they would flicker from far away.
    setRange(view.distance / 50, 3000);
    camera.position.set(view.x, view.y, view.z);
    camera.lookAt(view.target.x, view.target.y, view.target.z);
    daylight.show(clock.hour, view.distance);
    shadows?.update(seconds);
  } else {
    if (driving) chase.update(seconds, look, carState);
    const followed = driving ? carState : person;
    const view = (driving ? carCamera : followCamera).update(seconds, followed, look);
    world.update(followed.x, followed.z);
    character.object.visible = !driving && view.showPerson;
    setRange(0.1, 1000);
    camera.position.set(view.x, view.y, view.z);
    camera.lookAt(followed.x, view.targetY, followed.z);
    daylight.show(clock.hour);
    shadows?.update(seconds, followed);
  }
  renderer.render(scene, camera);

  // While driving, the arrow of the player is the car.
  const marks: Mark[] = [{ kind: "home", x: home.x, z: home.z }];
  if (!driving) marks.push({ kind: "car", x: carState.x, z: carState.z });
  minimap.update(timeMs, driving ? carState : person, marks);
  const { calls, triangles } = renderer.info.render;
  perfPanel.update(timeMs, calls, triangles, DETAILS[detail.quality].name);
});

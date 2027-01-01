import * as THREE from "three";
import { expect, test } from "vitest";
import { createDaylight } from "../../src/play/daylight";
import { createShadows } from "../../src/play/shadows";

const FRAME = 1 / 60;
const PLACE = { x: 3, y: 62, z: -7.6 };

function create() {
  const daylight = createDaylight();
  const { sun } = daylight;
  const shadows = createShadows(sun);
  /** Shows one picture, and says whether the shadows were drawn again for it. */
  const show = (hour: number, around?: typeof PLACE, seconds = FRAME): boolean => {
    daylight.show(hour);
    shadows.update(seconds, around);
    const drawn = sun.shadow.needsUpdate;
    sun.shadow.needsUpdate = false; // as three.js does
    return drawn;
  };
  return { daylight, sun, show, shadows };
}
const direction = (sun: THREE.DirectionalLight) => sun.position.clone().sub(sun.target.position).normalize();

test("the sunlight keeps its direction, wherever the player is", () => {
  const plain = createDaylight();
  const { sun, show } = create();
  for (const hour of [8, 12, 15.5, 19]) {
    for (const x of [-200, 0, 230]) {
      show(hour, { ...PLACE, x }, 1);
      plain.show(hour);
      expect(direction(sun).distanceTo(direction(plain.sun))).toBeLessThan(1e-9);
    }
  }
});

test("a picture of the same place and time uses the shadows that are there", () => {
  const { show } = create();
  expect(show(15.5, PLACE)).toBe(true);
  for (let i = 0; i < 100; i++) expect(show(15.5, PLACE)).toBe(false);
  expect(show(15.5, { ...PLACE, x: PLACE.x + 5 })).toBe(false);
  expect(show(15.5, { ...PLACE, x: PLACE.x + 9 })).toBe(true);
});

test("the player always stays well inside the shadows, also after a jump to somewhere else", () => {
  const { sun, show } = create();
  show(15.5, PLACE);
  for (let i = 0; i < 300; i++) {
    const around = { ...PLACE, z: PLACE.z - i * 0.25 }; // 15 m per second
    show(15.5, around);
    expect(sun.target.position.distanceTo(new THREE.Vector3().copy(around))).toBeLessThan(10);
  }
  expect(show(15.5, { x: -200, y: 70, z: -170 })).toBe(true);
});

test("the shadows follow the sun in steps too small to see, and not in every picture", () => {
  const { daylight, sun, show } = create();
  show(15.5, PLACE);
  let last = direction(sun);
  let count = 0;
  const seconds = 60;
  for (let i = 1; i <= seconds * 60; i++) {
    if (!show(15.5 + i / 3600, PLACE)) continue;
    count++;
    daylight.show(15.5 + i / 3600);
    expect(last.angleTo(direction(sun))).toBeLessThan((0.2 * Math.PI) / 180);
    last = direction(sun);
    show(15.5 + i / 3600, PLACE);
  }
  expect(count).toBeGreaterThan(seconds);
  expect(count).toBeLessThan(2.5 * seconds);
});

test("when the time runs fast, the shadows are drawn at most ten times per second", () => {
  const { show } = create();
  show(9, PLACE);
  let count = 0;
  for (let i = 1; i <= 120; i++) if (show(9 + (6.5 * i) / 120, PLACE)) count++;
  expect(count).toBeGreaterThan(10);
  expect(count).toBeLessThanOrEqual(21);
});

test("there are no shadows from above, and drawing them costs nothing at night", () => {
  const { sun, show } = create();
  show(15.5, PLACE);
  expect(sun.shadow.intensity).toBe(1);
  expect(show(12, undefined, 1)).toBe(false);
  expect(sun.shadow.intensity).toBe(0);
  // Back in the street, they are right at once.
  expect(show(12, PLACE, 1)).toBe(true);
  expect(sun.shadow.intensity).toBe(1);
  expect(show(23, { ...PLACE, x: 200 }, 1)).toBe(false);
});

test.each(["full", "simple"] as const)("with %s detail, a small step moves the shadow map by whole points", (detail) => {
  const { sun, show, shadows } = create();
  shadows.setDetail(detail);
  const points = (): [number, number] => {
    const toSun = direction(sun);
    const right = new THREE.Vector3(0, 1, 0).cross(toSun).normalize();
    const up = toSun.clone().cross(right);
    const point = (sun.shadow.camera.right - sun.shadow.camera.left) / sun.shadow.mapSize.x;
    return [sun.target.position.dot(right) / point, sun.target.position.dot(up) / point];
  };
  for (let i = 0; i < 10; i++) {
    expect(show(15.5, { ...PLACE, x: PLACE.x + i * 9.137 }, 1)).toBe(true);
    for (const at of points()) expect(Math.abs(at - Math.round(at))).toBeLessThan(1e-6);
  }
});

test("the shadows fade at the edge, and the shader of three.js is changed only once", () => {
  createShadows(new THREE.DirectionalLight());
  const shader = THREE.ShaderChunk.shadowmap_pars_fragment;
  expect(shader.match(/float edge = smoothstep/g)).toHaveLength(1);
  // It is the kind of shadow that the renderer uses by itself.
  expect(shader.indexOf("float edge")).toBeLessThan(shader.indexOf("SHADOWMAP_TYPE_VSM"));
});

test("simple shadows have fewer points and are drawn less often", () => {
  const count = (detail: "full" | "simple"): { points: number; drawn: number } => {
    const { sun, show, shadows } = create();
    shadows.setDetail(detail);
    let drawn = 0;
    for (let i = 0; i < 30 * 60; i++) if (show(15.5 + i / 3600, PLACE)) drawn++;
    return { points: sun.shadow.mapSize.x * sun.shadow.mapSize.y, drawn };
  };
  const full = count("full");
  const simple = count("simple");
  expect(simple.points).toBe(full.points / 4);
  expect(simple.drawn).toBeLessThan(0.6 * full.drawn);
});

test("without shadows nothing is drawn, the light stays, and they are right at once when they return", () => {
  const { sun, show, shadows } = create();
  show(15.5, PLACE);
  shadows.setDetail("off");
  expect(sun.castShadow).toBe(false);
  expect(show(18, { ...PLACE, x: 200 }, 1)).toBe(false);
  const plain = createDaylight();
  plain.show(18);
  expect(direction(sun).distanceTo(direction(plain.sun))).toBeLessThan(1e-9);
  shadows.setDetail("simple");
  expect(sun.castShadow).toBe(true);
  expect(show(18, { ...PLACE, x: 200 }, 0)).toBe(true);
});

test("another detail draws the shadows again, also when nobody moves", () => {
  const { show, shadows } = create();
  show(15.5, PLACE, 1);
  for (const detail of ["simple", "full"] as const) {
    expect(show(15.5, PLACE, 1)).toBe(false);
    shadows.setDetail(detail);
    expect(show(15.5, PLACE, 0)).toBe(true);
  }
});

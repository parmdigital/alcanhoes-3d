import * as THREE from "three";
import { expect, test } from "vitest";
import { createDaylight } from "../../src/play/daylight";

const daylight = createDaylight();
const find = <T extends THREE.Object3D>(type: new (...args: never[]) => T): T => {
  let found: T | undefined;
  daylight.object.traverse((o) => {
    if (o instanceof type) found = o;
  });
  return found!;
};
const sun = find(THREE.DirectionalLight);
const sky = find(THREE.HemisphereLight);
const dome = find(THREE.Mesh) as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
const color = (name: string): THREE.Color => dome.material.uniforms[name]!.value as THREE.Color;
const HOURS = Array.from({ length: 24 * 60 }, (_, i) => i / 60);

test("the sunlight comes from the east in the morning, the south at noon and the west in the evening", () => {
  daylight.show(9);
  expect(sun.position.x).toBeGreaterThan(0.5);
  daylight.show(13.5);
  expect(sun.position.z).toBeGreaterThan(0.5);
  expect(Math.abs(sun.position.x)).toBeLessThan(0.1);
  daylight.show(18.5);
  expect(sun.position.x).toBeLessThan(-0.9);
  expect(sun.position.y).toBeGreaterThan(0);
  expect(sun.position.length()).toBeCloseTo(1);
});

test("there is no sunlight at night, and always enough light to see the way", () => {
  for (const hour of HOURS) {
    daylight.show(hour);
    if (sun.position.y <= 0) expect(sun.intensity).toBe(0);
    expect(sky.intensity).toBeGreaterThan(0.7);
    expect(Math.max(sky.color.r, sky.color.g, sky.color.b)).toBeCloseTo(1);
  }
  daylight.show(13);
  const noon = sky.intensity;
  daylight.show(22);
  expect(sky.intensity).toBeLessThan(0.45 * noon);
});

test("nothing jumps within a tenth of a real second, also at sunrise and midnight", () => {
  const look = (hour: number): number[] => {
    daylight.show(hour);
    return [sun.intensity, sky.intensity, ...sky.color.toArray(), ...color("top").toArray(), ...color("horizon").toArray()];
  };
  // One game minute takes one real second.
  const steps = HOURS.length * 10;
  let before = look(24 - 1 / 600);
  let largest = 0;
  for (let i = 0; i < steps; i++) {
    const now = look(i / 600);
    largest = Math.max(largest, ...now.map((value, k) => Math.abs(value - before[k]!)));
    before = now;
  }
  expect(largest).toBeLessThan(0.03);
});

test("the ground fades into the colour of the horizon, and from above the village stays clear", () => {
  for (const hour of [9, 15.5, 19.4, 22]) {
    daylight.show(hour);
    expect(daylight.fog.color.equals(color("horizon"))).toBe(true);
  }
  daylight.show(12);
  const street = { near: daylight.fog.near, far: daylight.fog.far };
  for (const distance of [25, 150, 600]) {
    daylight.show(12, distance);
    expect(daylight.fog.near).toBeGreaterThan(1.5 * distance);
    expect(daylight.fog.far).toBeGreaterThan(daylight.fog.near + 300);
    // The ground goes on for 3000 m, so that its edge is always behind the fog.
    expect(daylight.fog.far).toBeLessThan(2000);
  }
  daylight.show(12);
  expect({ near: daylight.fog.near, far: daylight.fog.far }).toEqual(street);
});

test("the sky is behind everything and never cut away", () => {
  expect(dome.frustumCulled).toBe(false);
  expect(dome.renderOrder).toBeLessThan(0);
  expect(dome.material.depthWrite).toBe(false);
  expect(dome.material.depthTest).toBe(false);
  daylight.show(18);
  expect((dome.material.uniforms.toSun!.value as THREE.Vector3).equals(sun.position)).toBe(true);
});

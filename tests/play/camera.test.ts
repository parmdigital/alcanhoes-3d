import { beforeAll, expect, test } from "vitest";
import type { Collider, Point, World } from "../../src/contracts/world";
import { BEHIND_CAR, CLEARANCE, createFollowCamera, EYE_HEIGHT, FULL_DISTANCE } from "../../src/play/camera";
import { PERSON } from "../../src/play/walk";
import { loadMockWorld } from "../../src/world/mock";

let world: World;
beforeAll(async () => {
  world = await loadMockWorld();
});

/** Distance to a mock building, 0 inside. They are all rectangles, so this needs no game code. */
function distanceTo({ footprint }: Collider, p: Point): number {
  const [origin, along, , across] = footprint;
  if (!origin || !along || !across) throw new Error("not a rectangle");
  const outside = (end: Point): number => {
    const length = Math.hypot(end.x - origin.x, end.z - origin.z);
    const t = ((p.x - origin.x) * (end.x - origin.x) + (p.z - origin.z) * (end.z - origin.z)) / length;
    return Math.max(0, -t, t - length);
  };
  return Math.hypot(outside(along), outside(across));
}

/** Places next to every wall and corner of the mock village where a person can stand. */
function standingPlaces(): Point[] {
  const places: Point[] = [];
  for (const { footprint } of world.colliders) {
    const cx = footprint.reduce((sum, p) => sum + p.x, 0) / footprint.length;
    const cz = footprint.reduce((sum, p) => sum + p.z, 0) / footprint.length;
    for (let i = 0; i < 24; i++) {
      const angle = (i / 24) * 2 * Math.PI;
      // Walk in from outside until the person touches a wall.
      for (let r = 15; r > 0; r -= 0.02) {
        const p = { x: cx + Math.cos(angle) * r, z: cz + Math.sin(angle) * r };
        if (world.colliders.some((c) => distanceTo(c, p) < PERSON.radius + 0.02)) {
          if (world.colliders.every((c) => distanceTo(c, p) >= PERSON.radius)) places.push(p);
          break;
        }
      }
    }
  }
  return places;
}

test("the camera is never in a building or the ground, and always sees the person", () => {
  const places = standingPlaces();
  expect(places.length).toBeGreaterThan(200);
  let cameCloser = 0;
  const problems: string[] = [];

  for (const place of places) {
    const person = { ...place, y: world.heightAt(place.x, place.z) };
    const around = world.colliders.filter((c) => distanceTo(c, place) < 7);
    for (const pitch of [-0.1, 0.3, 0.7, 1.2]) {
      for (let i = 0; i < 16; i++) {
        const heading = (i / 16) * 2 * Math.PI;
        const view = createFollowCamera(world).update(1 / 60, person, { heading, pitch });
        const eyes = person.y + EYE_HEIGHT;
        const length = Math.hypot(view.x - place.x, view.y - eyes, view.z - place.z);
        if (length < FULL_DISTANCE - 0.1) cameCloser++;

        const label = `${place.x.toFixed(1)}, ${place.z.toFixed(1)}, ${heading}, ${pitch}`;
        if (view.y < world.heightAt(view.x, view.z) + CLEARANCE - 0.001) problems.push(`ground ${label}`);
        for (const c of around) {
          const beside = view.y - CLEARANCE < c.top;
          if (beside && distanceTo(c, view) < CLEARANCE - 0.01) problems.push(`wall ${label}`);
          for (let t = 0; t <= 1; t += 0.02) {
            const p = { x: place.x + (view.x - place.x) * t, z: place.z + (view.z - place.z) * t };
            if (eyes + (view.y - eyes) * t < c.top && distanceTo(c, p) === 0) {
              problems.push(`hidden ${label}`);
              break;
            }
          }
        }
      }
    }
  }
  expect(problems).toEqual([]);
  // Proves that many of these views really had something in the way.
  expect(cameCloser).toBeGreaterThan(1000);
});

/** One building to the south of the person, who looks north with the camera behind. */
const wall: Collider = {
  id: "wall",
  footprint: [
    { x: -10, z: 2 },
    { x: 10, z: 2 },
    { x: 10, z: 4 },
    { x: -10, z: 4 },
  ],
  bottom: 0,
  top: 10,
};
const north = { heading: 0, pitch: 0 };

function flatWorld(...colliders: Collider[]): World {
  return { ...world, colliders, heightAt: () => 0 };
}

test("in the open the camera keeps its full distance", () => {
  const view = createFollowCamera(flatWorld()).update(1 / 60, { x: 0, y: 0, z: 0 }, north);
  expect(view.z).toBeCloseTo(FULL_DISTANCE);
  expect(view.showPerson).toBe(true);
});

test("the camera comes closer at once, and stops just before the wall", () => {
  const camera = createFollowCamera(flatWorld(wall));
  expect(camera.update(1 / 60, { x: 0, y: 0, z: -20 }, north).z).toBeCloseTo(-20 + FULL_DISTANCE);
  expect(camera.update(1 / 60, { x: 0, y: 0, z: 0 }, north).z).toBeCloseTo(2 - CLEARANCE, 2);
});

test("with the back against a wall the person is not drawn", () => {
  const camera = createFollowCamera(flatWorld(wall));
  const view = camera.update(1 / 60, { x: 0, y: 0, z: 2 - PERSON.radius }, north);
  expect(view.showPerson).toBe(false);
});

test("a new list of colliders counts at once, such as when a car has moved", () => {
  const changing = { ...flatWorld() };
  const camera = createFollowCamera(changing);
  expect(camera.update(1 / 60, { x: 0, y: 0, z: 0 }, north).z).toBeCloseTo(FULL_DISTANCE);
  Object.assign(changing, { colliders: [wall] });
  expect(camera.update(1 / 60, { x: 0, y: 0, z: 0 }, north).z).toBeCloseTo(2 - CLEARANCE, 2);
});

test("behind a car it keeps further away", () => {
  const view = createFollowCamera(flatWorld(), BEHIND_CAR).update(1 / 60, { x: 0, y: 0, z: 0 }, north);
  expect(view.z).toBeCloseTo(BEHIND_CAR.distance);
});

test("the camera looks over a low wall", () => {
  const camera = createFollowCamera(flatWorld({ ...wall, top: 1 }));
  expect(camera.update(1 / 60, { x: 0, y: 0, z: 0 }, north).z).toBeCloseTo(FULL_DISTANCE);
});

test("the camera moves back gently, equally fast at any frame rate", () => {
  const after = (rate: number, seconds: number): number => {
    const camera = createFollowCamera(flatWorld(wall));
    camera.update(1 / rate, { x: 0, y: 0, z: 0 }, north);
    let z = 0;
    // Around the corner there is no wall behind the person.
    for (let i = 0; i < rate * seconds; i++) z = camera.update(1 / rate, { x: 20, y: 0, z: 0 }, north).z;
    return z;
  };
  expect(after(60, 0.5)).toBeLessThan(FULL_DISTANCE - 0.3);
  expect(after(60, 3)).toBeCloseTo(FULL_DISTANCE, 1);
  expect(after(30, 0.5)).toBeCloseTo(after(60, 0.5), 3);
  expect(after(144, 0.5)).toBeCloseTo(after(60, 0.5), 3);
});

test("on a steep hill the camera stays above the ground behind the person", () => {
  const heightAt = (_x: number, z: number): number => -z / 2; // climbs to the north
  const south = { heading: Math.PI, pitch: 0 }; // so the camera is uphill
  const view = createFollowCamera({ ...flatWorld(), heightAt }).update(1, { x: 0, y: 0, z: 0 }, south);
  expect(view.y - heightAt(view.x, view.z)).toBeCloseTo(CLEARANCE, 2);
  expect(view.z).toBeLessThan(-2);
});

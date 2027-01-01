import { readFileSync } from "node:fs";
import * as THREE from "three";
import { expect, test } from "vitest";
import { drawFacades } from "../../src/world/facades";
import type { BuildingsFile, RoadsFile, TreesFile, WallsFile } from "../../src/world/map-file";
import { type Opening, planOpenings } from "../../src/world/openings";
import { roofHeight } from "../../src/world/roofs";
import { chooseStyles, createRandom, differences } from "../../src/world/styles";
import { readTerrain } from "../../src/world/terrain";
import { createVillage } from "../../src/world/village";
import { createFinder, isInside, placeOn, wallsOf } from "../../src/world/walls";

const read = (name: string) => new Uint8Array(readFileSync(`public/data/${name}`));
const json = (name: string): unknown => JSON.parse(new TextDecoder().decode(read(name)));
const file = json("buildings.json") as BuildingsFile;
const village = createVillage({
  roads: json("roads.json") as RoadsFile,
  buildings: file,
  walls: json("walls.json") as WallsFile,
  trees: json("trees.json") as TreesFile,
}, readTerrain(read("terrain.bin").buffer));
const { roads, heightAt } = village;
const colliders = village.colliders.slice(0, file.buildings.length); // walls and trees come after the houses

const finder = createFinder(colliders, roads);
const isWalled = createFinder(village.colliders.slice(file.buildings.length), []).isBuilt;
const near = (index: number): number[] => finder.buildingsNear(index, 3);
const styles = chooseStyles(colliders.map(({ id }) => id), near);
const houses = colliders.map((collider, i) => {
  const roof = file.buildings[i]!.roof;
  return { collider, roof, openings: planOpenings({ collider, roof }, styles[i]!, { finder, isWalled, heightAt }) };
});
/** The id of each house with an opening for which something is wrong. */
const housesWhere = (isWrong: (o: Opening, house: (typeof houses)[number]) => boolean): string[] =>
  houses.filter((house) => house.openings.some((o) => isWrong(o, house))).map(({ collider }) => collider.id);
const isOnGround = ({ kind }: Opening): boolean => kind === "door" || kind === "gate";
/** From one side of the frame to the other. */
const across = (o: Opening): number[] =>
  Array.from({ length: 9 }, (_, i) => o.along + (i / 8 - 0.5) * (o.width + 0.28));

test("two houses next to each other never look the same", () => {
  let pairs = 0;
  styles.forEach((style, i) => {
    for (const other of near(i)) {
      pairs++;
      expect(differences(style, styles[other]!), colliders[i]!.id).toBeGreaterThanOrEqual(2);
    }
  });
  expect(pairs).toBeGreaterThan(500);
});

test("the village has all colours, and most walls are white", () => {
  const walls = styles.map(({ wall }) => wall);
  expect(new Set(walls).size).toBe(7);
  const white = walls.filter((wall) => wall === 0xf1eee6 || wall === 0xe4dfd2).length / walls.length;
  expect(white).toBeGreaterThan(0.4);
  expect(white).toBeLessThan(0.7);
});

test("a house looks the same each time, and the random numbers are spread evenly", () => {
  expect(chooseStyles(colliders.map(({ id }) => id), near)).toEqual(styles);
  const random = createRandom("b1,2");
  const numbers = Array.from({ length: 2000 }, random);
  expect(Math.min(...numbers)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...numbers)).toBeLessThan(1);
  expect(numbers.reduce((a, b) => a + b) / 2000).toBeCloseTo(0.5, 1);
});

test("nearly every house on a street has a door to the street", () => {
  const onStreet = houses.filter(({ openings }) => openings.some((o) => o.onStreet));
  expect(onStreet.length).toBeGreaterThan(230);
  const without = onStreet.filter(({ openings }) => !openings.some((o) => o.kind === "door" && o.onStreet));
  expect(without.length).toBeLessThanOrEqual(1);
});

test("a long front has more than one door, and they are not close together", () => {
  let several = 0;
  for (const { collider, openings } of houses) {
    const doors = openings.filter(({ kind }) => kind === "door").map(({ along }) => along).sort((a, b) => a - b);
    if (doors.length > 1) several++;
    doors.slice(1).forEach((along, i) => expect(along - doors[i]!, collider.id).toBeGreaterThanOrEqual(9));
  }
  expect(several).toBeGreaterThan(30);
});

test("no opening is cut off by the roof, or reaches past the end of its wall", () => {
  const wrong = housesWhere((o, { roof }) =>
    across(o).some((along) => roofHeight(roof, placeOn(o.wall, along)) < o.top + 0.14 + 0.19),
  );
  expect(wrong).toEqual([]);
  expect(housesWhere((o) => across(o).some((along) => along < 0.1 || along > o.wall.length - 0.1))).toEqual([]);
});

test("no opening is buried, and doors stand on the ground", () => {
  const ground = (o: Opening): number[] =>
    across(o).slice(1, -1).map((along) => placeOn(o.wall, along)).map(({ x, z }) => heightAt(x, z));
  expect(housesWhere((o) => Math.max(...ground(o)) > o.bottom + 0.03)).toEqual([]);
  expect(housesWhere((o) => !isOnGround(o) && Math.max(...ground(o)) > o.bottom - 0.9 && o.kind === "window")).toEqual([]);
  expect(housesWhere((o) => isOnGround(o) && o.bottom - Math.max(...ground(o)) > 0.1)).toEqual([]);
  expect(housesWhere((o) => o.ground > Math.min(...ground(o)) + 0.05)).toEqual([]);
});

test("there is open air in front of every opening", () => {
  const isBlocked = (o: Opening): boolean =>
    [across(o)[0]!, o.along, across(o)[8]!].some((along) => {
      const p = placeOn(o.wall, along, 0.4);
      return colliders.some(({ footprint }) => isInside(p, footprint));
    });
  expect(housesWhere(isBlocked)).toEqual([]);
});

test("openings do not overlap", () => {
  const isOverlapping = (a: Opening, { openings }: (typeof houses)[number]): boolean =>
    openings.some(
      (b) =>
        a !== b &&
        a.wall === b.wall &&
        Math.abs(a.along - b.along) < (a.width + b.width) / 2 + 0.28 &&
        a.bottom - 0.14 < b.top + 0.14 &&
        b.bottom - 0.14 < a.top + 0.14,
    );
  expect(housesWhere(isOverlapping)).toEqual([]);
});

test("a house that stands back from the road or behind another is not on the street", () => {
  const box = (id: string, z: number, depth = 6) => ({
    id,
    footprint: [{ x: 0, z }, { x: 8, z }, { x: 8, z: z + depth }, { x: 0, z: z + depth }],
    bottom: -0.3,
    top: 4,
  });
  const road = { id: "r", surface: "road", width: 4, points: [{ x: -50, z: 0 }, { x: 50, z: 0 }] } as const;
  const plan = (...boxes: ReturnType<typeof box>[]): Opening[] =>
    planOpenings({ collider: boxes[0]!, roof: { kind: "flat", altitude: 4, at: [0, 0], fall: [0, 0] } }, styles[0]!, {
      isWalled: () => false,
      finder: createFinder(boxes, [road]),
      heightAt: () => 0,
    });
  const door = plan(box("a", 4)).find(({ kind }) => kind === "door")!;
  expect(door.onStreet).toBe(true);
  expect(door.wall.out.z).toBeCloseTo(-1); // towards the road, in the north
  expect(plan(box("a", 9)).some((o) => o.onStreet)).toBe(false);
  expect(plan(box("a", 7)).some((o) => o.onStreet)).toBe(true);
  expect(plan(box("a", 7), box("b", 3, 2)).some((o) => o.onStreet)).toBe(false);
});

test("the church and the market stay plain until they are built", () => {
  const meshes = village.object.children.filter(({ name }) => name === "facades") as THREE.Mesh[];
  for (const place of [{ x: -17.9, z: -9.6 }, { x: -209.9, z: -216.7 }]) {
    const building = colliders.find(({ footprint }) => isInside(place, footprint))!;
    const walls = wallsOf(building.footprint);
    const touches = meshes.some((mesh) => {
      const position = mesh.geometry.getAttribute("position");
      for (let i = 0; i < position.count; i++) {
        const p = { x: position.getX(i), z: position.getZ(i) };
        for (const wall of walls) {
          const out = (p.x - wall.start.x) * wall.out.x + (p.z - wall.start.z) * wall.out.z;
          const along = (p.x - wall.start.x) * -wall.out.z + (p.z - wall.start.z) * wall.out.x;
          if (Math.abs(out - 0.03) < 0.001 && along > 0.3 && along < wall.length - 0.3) return true;
        }
      }
      return false;
    });
    expect(touches, building.id).toBe(false);
  }
});

test("everything that is drawn faces away from its wall, and is light enough for a phone", () => {
  const facades = village.object.children.filter(({ name }) => name === "facades") as THREE.Mesh[];
  const triangles = facades.reduce((sum, { geometry }) => sum + geometry.getAttribute("position").count / 3, 0);
  expect(triangles).toBeLessThan(120_000);
  expect(facades.length).toBeLessThan(30);

  const house = houses.find(({ openings }) => openings.some(({ kind }) => kind === "balcony"))!;
  for (const o of house.openings) {
    const [mesh] = drawFacades([{ openings: [o], style: styles[0]! }]);
    const position = mesh!.geometry.getAttribute("position");
    const normal = mesh!.geometry.getAttribute("normal");
    let front = 0;
    for (let i = 0; i < position.count; i++) {
      const out = normal.getX(i) * o.wall.out.x + normal.getZ(i) * o.wall.out.z;
      expect(out).toBeGreaterThan(-0.01);
      if (out > 0.99) front++;
      const distance =
        (position.getX(i) - o.wall.start.x) * o.wall.out.x + (position.getZ(i) - o.wall.start.z) * o.wall.out.z;
      expect(distance).toBeGreaterThan(-0.001);
    }
    expect(front).toBeGreaterThan(0);
  }
});

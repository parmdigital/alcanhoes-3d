import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Landmark, Road } from "../../src/contracts/world";
import { drawMinimap } from "../../src/ui/minimap-draw";
import { createMinimap, type MinimapPlayer, type MinimapView } from "../../src/ui/minimap";

// How the map looks is tested in minimap-draw.test.ts. Here, only when and with what it is drawn.
vi.mock("../../src/ui/minimap-draw", () => ({ drawMinimap: vi.fn() }));
const drawings = vi.mocked(drawMinimap);

/** A small stand-in for an element of the page. It counts how often its text changes. */
class FakeElement {
  readonly style: Record<string, string> = {};
  readonly children: FakeElement[] = [];
  width = 0;
  height = 0;
  textChanges = 0;
  #text = "";
  constructor(readonly tag: string) {}
  get textContent(): string {
    return this.#text;
  }
  set textContent(text: string) {
    this.#text = text;
    this.textChanges++;
  }
  append(...children: FakeElement[]): void {
    this.children.push(...children);
  }
  getContext(): object {
    return {};
  }
}

const road = (name: string | undefined, ...pairs: [number, number][]): Road => ({
  id: JSON.stringify(pairs),
  ...(name === undefined ? {} : { name }),
  surface: "road",
  width: 6,
  points: pairs.map(([x, z]) => ({ x, z })),
});
const ROADS = [road("Rua A", [0, 0], [100, 0]), road("Rua B", [100, 0], [100, 100])];
const START: MinimapPlayer = { x: 10, z: 0, heading: 0 };

let parent: FakeElement;
let view: MinimapView;
let canvas: FakeElement;
let street: FakeElement;

function create(landmarks: Landmark[] = [], ratio = 1): void {
  vi.stubGlobal("window", { devicePixelRatio: ratio });
  parent = new FakeElement("body");
  view = createMinimap(parent as unknown as HTMLElement, { roads: ROADS, landmarks });
  const element = view.element as unknown as FakeElement;
  canvas = element.children.find((child) => child.tag === "canvas")!;
  street = element.children.at(-1)!;
}

beforeEach(() => {
  vi.stubGlobal("document", { createElement: (tag: string) => new FakeElement(tag) });
  drawings.mockClear();
  create();
});
afterEach(() => vi.unstubAllGlobals());

test("it adds itself to the parent, marks north and lets touches through", () => {
  expect(parent.children).toEqual([view.element]);
  expect(view.element.style.pointerEvents).toBe("none");
  expect((view.element as unknown as FakeElement).children.map((c) => c.textContent)).toContain("N");
  expect(view.element.style.position).toBeUndefined();
});

test.each([
  [1, 120],
  [1.25, 150],
  [2, 240],
  [3, 240],
])("at a pixel ratio of %d the canvas is %i pixels wide", (ratio, pixels) => {
  create([], ratio);
  view.update(0, START);
  expect([canvas.width, canvas.height]).toEqual([pixels, pixels]);
  expect([canvas.style.width, canvas.style.height]).toEqual(["120px", "120px"]);
  expect(drawings.mock.lastCall![1]).toMatchObject({ widthPixels: pixels, widthMetres: 150 });
});

test("a later change of ratio changes the canvas and draws at once, even standing still", () => {
  view.update(0, START);
  vi.stubGlobal("window", { devicePixelRatio: 2 });
  view.update(16, START);
  expect(canvas.width).toBe(240);
  expect(drawings).toHaveBeenCalledTimes(2);
  view.update(32, START);
  expect(drawings).toHaveBeenCalledTimes(2);
});

test.each([30, 60, 144])("at %i frames per second it draws at most 10 times per second", (fps) => {
  for (let i = 0; i < fps * 5; i++) view.update((i * 1000) / fps, { ...START, x: i * 0.01 });
  expect(drawings.mock.calls.length).toBeLessThanOrEqual(50);
  expect(drawings.mock.calls.length).toBeGreaterThan(35);
});

test("standing still it does not draw, and then draws when the player moves or turns", () => {
  for (let ms = 0; ms < 3000; ms += 16) view.update(ms, { ...START });
  expect(drawings).toHaveBeenCalledTimes(1);
  view.update(3000, { ...START, heading: 0.1 });
  expect(drawings).toHaveBeenCalledTimes(2);
  view.update(3200, { ...START, heading: 0.1, z: 0.1 });
  expect(drawings).toHaveBeenCalledTimes(3);
});

test("the last place is drawn, also when the player stops between two drawings", () => {
  view.update(0, START);
  const stopped = { ...START, x: 11 };
  for (let ms = 16; ms < 300; ms += 16) view.update(ms, stopped);
  expect(drawings).toHaveBeenCalledTimes(2);
  expect(drawings.mock.lastCall![1].player).toEqual(stopped);
});

test("a player object that the caller changes and uses again still counts as moved", () => {
  const player = { ...START };
  view.update(0, player);
  player.x = 20;
  view.update(200, player);
  expect(drawings).toHaveBeenCalledTimes(2);
});

test("the text changes only when the name of the street changes", () => {
  let ms = 0;
  const walk = (x: number, z: number): void => view.update((ms += 200), { x, z, heading: 0 });
  expect(street.textContent).toBe("");
  for (let x = 10; x <= 100; x += 1) walk(x, 0);
  expect(street.textContent).toBe("Rua A");
  expect(street.textChanges).toBe(1);
  for (let z = 1; z <= 50; z += 1) walk(100, z);
  expect(street.textContent).toBe("Rua B");
  expect(street.textChanges).toBe(2);
  walk(50, 50);
  walk(50, 51);
  expect(street.textContent).toBe("");
  expect(street.textChanges).toBe(3);
  expect(street.style.height).toBe("48px"); // the empty line keeps its place
});

test("next to a landmark its name is shown, and after that the street again", () => {
  create([{ id: "igreja", name: "Igreja", x: 50, z: 6 }]);
  let ms = 0;
  const walk = (x: number): string => {
    view.update((ms += 200), { x, z: 0, heading: 0 });
    return street.textContent;
  };
  expect([20, 38, 41, 50, 59, 62].map(walk)).toEqual(["Rua A", "Rua A", "Igreja", "Igreja", "Igreja", "Rua A"]);
});

test("landmarks outside the circle move to its edge, in the same direction", () => {
  const landmark = (x: number, z: number): Landmark => ({ id: `${x}`, name: "Marco", x, z });
  create([landmark(30, 0), landmark(70, 60), landmark(-990, -1000)]);
  view.update(0, START);
  const [near, corner, far] = drawings.mock.lastCall![1].landmarks;
  expect(near).toMatchObject({ x: 30, z: 0 });
  for (const [moved, east, south] of [[corner!, 60, 60], [far!, -1000, -1000]] as const) {
    const [x, z] = [moved.x - START.x, moved.z - START.z];
    expect(Math.hypot(x, z)).toBeCloseTo(67.5); // the circle ends at 75 m
    expect(x / z).toBeCloseTo(east / south);
    expect(Math.sign(x)).toBe(Math.sign(east));
  }
});

test("marks outside the circle stay whole inside its edge, in the same direction", () => {
  view.update(0, START, [{ kind: "home", x: 20, z: 0 }, { kind: "car", x: 310, z: 400 }]);
  const [near, far] = drawings.mock.lastCall![1].marks!;
  expect(near).toEqual({ kind: "home", x: 20, z: 0 });
  const [x, z] = [far!.x - START.x, far!.z - START.z];
  expect(Math.hypot(x, z)).toBeCloseTo(64.5); // the circle ends at 75 m, and a mark is 9 m large
  expect(x / z).toBeCloseTo(300 / 400);
  expect(x).toBeGreaterThan(0);
});

test("standing still it draws again when a mark moves, comes or goes", () => {
  const car = { kind: "car" as const, x: 30, z: 0 };
  view.update(0, START, [car]);
  view.update(200, START, [{ ...car }]);
  expect(drawings).toHaveBeenCalledTimes(1);
  car.x = 31;
  view.update(400, START, [car]);
  expect(drawings).toHaveBeenCalledTimes(2);
  view.update(600, START, []);
  expect(drawings).toHaveBeenCalledTimes(3);
});

import { expect, test } from "vitest";
import type { Landmark, Road } from "../../src/contracts/world";
import { drawMinimap, type Minimap, type MinimapContext } from "../../src/ui/minimap-draw";

const SETTINGS = ["fillStyle", "strokeStyle", "lineWidth", "lineCap", "lineJoin"] as const;
type Settings = Pick<MinimapContext, (typeof SETTINGS)[number]>;

interface Call {
  readonly name: string;
  readonly args: readonly number[];
  readonly settings: Settings;
}

/** A small stand-in for a canvas context. It writes down each call with the settings at that time. */
function createContext() {
  const calls: Call[] = [];
  const stack: Settings[] = [];
  const settings = (): Settings => {
    const { fillStyle, strokeStyle, lineWidth, lineCap, lineJoin } = context;
    return { fillStyle, strokeStyle, lineWidth, lineCap, lineJoin };
  };
  const note = (name: string) => (...args: unknown[]) => {
    calls.push({ name, args: args as number[], settings: settings() });
  };
  const context: MinimapContext = {
    fillStyle: "pink",
    strokeStyle: "pink",
    lineWidth: 7,
    lineCap: "butt",
    lineJoin: "bevel",
    save: () => void stack.push(settings()),
    restore: () => void Object.assign(context, stack.pop()),
    clearRect: note("clearRect"),
    fillRect: note("fillRect"),
    beginPath: note("beginPath"),
    rect: note("rect"),
    clip: note("clip"),
    moveTo: note("moveTo"),
    lineTo: note("lineTo"),
    arc: note("arc"),
    closePath: note("closePath"),
    fill: note("fill"),
    stroke: note("stroke"),
  };
  return { context, calls, stack, settings };
}

// 200 pixels for 100 metres: 2 pixels per metre. The player is at the pixel 100, 100.
const EMPTY: Minimap = {
  widthPixels: 200,
  widthMetres: 100,
  roads: [],
  landmarks: [],
  player: { x: 30, z: -20, heading: 0 },
};

/** A road given in metres east and south of the player. */
const road = (width: number, ...pairs: [number, number][]): Road => ({
  id: JSON.stringify(pairs),
  surface: "road",
  width,
  points: pairs.map(([east, south]) => ({ x: 30 + east, z: -20 + south })),
});
const landmark = (east: number, south: number): Landmark => ({
  id: "marco",
  name: "Marco",
  x: 30 + east,
  z: -20 + south,
});

/** Draws and returns the paths, each with its points and the settings it was painted with. */
function draw(change: Partial<Minimap>) {
  const { context, calls } = createContext();
  drawMinimap(context, { ...EMPTY, ...change });
  const paths: { points: number[][]; arc?: readonly number[]; stroke?: Settings }[] = [];
  for (const { name, args, settings } of calls) {
    if (name === "beginPath") paths.push({ points: [] });
    const path = paths.at(-1);
    if (!path) continue;
    if (name === "moveTo" || name === "lineTo") path.points.push([...args]);
    if (name === "arc") path.arc = args;
    if (name === "stroke") path.stroke = settings;
  }
  // The first path only cuts off what is outside the map, and the last one is the player.
  return { calls, paths, things: paths.slice(1, -1), arrow: paths.at(-1)!.points };
}

const circle = (change: Partial<Minimap>) => {
  const [x, y, radius] = draw(change).things[0]!.arc!;
  return { x: x!, y: y!, radius: radius! };
};

test("it draws the background, the roads, the landmarks and the player, in this order", () => {
  const { calls, things } = draw({ landmarks: [landmark(5, 5)], roads: [road(4, [-10, 0], [10, 0])] });
  expect(calls[0]).toMatchObject({ name: "clearRect", args: [0, 0, 200, 200] });
  expect(calls[1]).toMatchObject({ name: "fillRect", args: [0, 0, 200, 200] });
  expect(things).toHaveLength(2);
  expect(things[0]!.points).toHaveLength(2);
  expect(things[1]!.arc).toBeDefined();
  expect(calls.at(-1)!.name).toBe("stroke"); // the outline of the player
});

test("everything after the background is cut off at the edge of the map", () => {
  const names = draw({}).calls.map((call) => call.name);
  expect(names.slice(0, 5)).toEqual(["clearRect", "fillRect", "beginPath", "rect", "clip"]);
});

test("a road that crosses the map with both ends outside is drawn without bending", () => {
  const { things } = draw({ roads: [road(4, [-300, -100], [300, 100])] });
  expect(things[0]!.points).toEqual([[-500, -100], [700, 300]]);
});

test("roads have their real width, but at least 1 pixel", () => {
  const roads = [road(6, [-10, 0], [10, 0]), road(0.2, [-10, 5], [10, 5])];
  expect(draw({ roads }).things.map((path) => path.stroke!.lineWidth)).toEqual([12, 1]);
});

test.each<[string, [number, number][]]>([
  ["to the north", [[-20, -60], [20, -60]]],
  ["to the east", [[60, -20], [60, 20]]],
  ["past a corner", [[40, -80], [80, -40]]],
  ["around a corner, without touching it", [[0, -60], [60, -60], [60, 0]]],
])("a road fully outside the map is left out: %s", (_name, points) => {
  expect(draw({ roads: [road(4, ...points)] }).things).toHaveLength(0);
});

test("a road is drawn if only its side is on the map", () => {
  expect(draw({ roads: [road(4, [-20, -51], [20, -51])] }).things).toHaveLength(1);
});

test("the arrow is in the middle and turns with the player", () => {
  const facing = (heading: number) => draw({ player: { ...EMPTY.player, heading } }).arrow;
  const [northTip, ...northRest] = facing(0);
  expect(northTip![0]).toBeCloseTo(100);
  expect(northTip![1]).toBeLessThan(100);
  for (const [, y] of northRest) expect(y).toBeGreaterThan(100);

  const [eastTip, ...eastRest] = facing(Math.PI / 2);
  expect(eastTip![0]).toBeGreaterThan(100);
  expect(eastTip![1]).toBeCloseTo(100);
  for (const [x] of eastRest) expect(x).toBeLessThan(100);
});

test("a near landmark is at its own place", () => {
  const { x, y } = circle({ landmarks: [landmark(10, -20)] });
  expect(x).toBeCloseTo(120);
  expect(y).toBeCloseTo(60);
});

test.each([
  ["east", 1000, 0],
  ["north-west", -1000, -1000],
  ["just inside the edge", 0, 49.9],
])("the icon of a landmark at the edge is whole: %s", (_name, east, south) => {
  const { things } = draw({ landmarks: [landmark(east, south)] });
  const { x, y, radius } = circle({ landmarks: [landmark(east, south)] });
  const whole = radius + things[0]!.stroke!.lineWidth / 2;
  for (const value of [x, y]) {
    expect(value - whole).toBeGreaterThanOrEqual(-1e-9);
    expect(value + whole).toBeLessThanOrEqual(200 + 1e-9);
  }
  // Still in the right direction from the player.
  expect((x - 100) * south).toBeCloseTo((y - 100) * east);
  expect((x - 100) * east + (y - 100) * south).toBeGreaterThan(0);
});

test("without roads or landmarks there is only the background and the player", () => {
  const { things, arrow } = draw({});
  expect(things).toHaveLength(0);
  expect(arrow).toHaveLength(4);
});

test("the settings of the context stay as they were", () => {
  const { context, stack, settings } = createContext();
  const before = settings();
  drawMinimap(context, { ...EMPTY, roads: [road(4, [0, 0], [9, 9])], landmarks: [landmark(1, 1)] });
  expect(settings()).toEqual(before);
  expect(stack).toHaveLength(0);
});

test("a mark is drawn around its place, with its own colour, below the player", () => {
  const draw = (kind: "home" | "car", x: number, z: number) => {
    const { context, calls } = createContext();
    drawMinimap(context, { ...EMPTY, marks: [{ kind, x, z }] });
    const fills = calls.filter(({ name }) => name === "fill").map(({ settings }) => settings.fillStyle);
    // Everything before the first fill belongs to the mark: there are no roads.
    const corners = calls
      .slice(0, calls.findIndex(({ name }) => name === "fill"))
      .filter(({ name }) => name === "moveTo" || name === "lineTo")
      .map(({ args }) => args);
    return { fills, xs: corners.map(([px]) => px!), ys: corners.map(([, py]) => py!) };
  };
  // 20 m east and 10 m north of the player, at 2 pixels per metre.
  const home = draw("home", 50, -30);
  expect(home.fills).toHaveLength(2);
  expect(home.fills[1]).toBe("#1f5fbf");
  expect((Math.min(...home.xs) + Math.max(...home.xs)) / 2).toBeCloseTo(140);
  expect(Math.min(...home.ys)).toBeLessThan(80);
  expect(Math.max(...home.ys)).toBeGreaterThan(80);
  expect(draw("car", 50, -30).fills[0]).not.toBe(home.fills[0]);
  // Very far away, the whole mark is still on the map.
  const far = draw("car", 9000, -9000);
  expect(Math.max(...far.xs)).toBeLessThanOrEqual(200);
  expect(Math.min(...far.ys)).toBeGreaterThanOrEqual(0);
});

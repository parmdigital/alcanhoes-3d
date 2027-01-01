import type { Landmark, Point, Road, World } from "../contracts/world";
import { minimapPosition } from "./minimap-view";

const BACKGROUND = "#dfe8cf";
const ROAD = "#7d7f86";
const LANDMARK = "#c2452d";
const PLAYER = "#1f5fbf";
const HOME = "#f2b417";
const CAR = "#b5452f"; // as in car-model.ts
const OUTLINE = "#ffffff";

// Shares of the width of the map, so that it looks the same on a sharp phone screen.
const LANDMARK_RADIUS = 0.03; // outline included
const MARK_RADIUS = 0.06; // outline included
const ARROW_LENGTH = 0.09;
const OUTLINE_WIDTH = 0.008;

/** The parts of a 2D canvas context that the map needs. */
export type MinimapContext = Pick<
  CanvasRenderingContext2D,
  | "save"
  | "restore"
  | "clearRect"
  | "fillRect"
  | "beginPath"
  | "rect"
  | "clip"
  | "moveTo"
  | "lineTo"
  | "arc"
  | "closePath"
  | "fill"
  | "stroke"
  | "fillStyle"
  | "strokeStyle"
  | "lineWidth"
  | "lineCap"
  | "lineJoin"
>;

/** Something that the player may want to find again. */
export interface Mark extends Point {
  readonly kind: "home" | "car";
}

// To the right and down, from -1 to 1. Seen from the side, because that is easy to recognise.
const SHAPES: Record<Mark["kind"], readonly (readonly [right: number, down: number])[]> = {
  home: [[0, -0.9], [0.95, 0], [0.65, 0], [0.65, 0.8], [-0.65, 0.8], [-0.65, 0], [-0.95, 0]],
  car: [[-0.45, -0.6], [0.35, -0.6], [0.6, -0.05], [0.98, 0.05], [0.98, 0.55], [-0.98, 0.55], [-0.98, 0], [-0.7, -0.05]],
};

export interface Minimap extends Pick<World, "roads" | "landmarks"> {
  /** Drawn in this order, above the landmarks. */
  readonly marks?: readonly Mark[];
  /** The map is square and starts at the top left corner of the canvas. */
  readonly widthPixels: number;
  /** How much of the village it shows from side to side. */
  readonly widthMetres: number;
  /** Heading in radians clockwise from north, as in the world contract. */
  readonly player: Point & { readonly heading: number };
}

/** Draws the whole map again, with north up and the player in the middle. */
export function drawMinimap(context: MinimapContext, map: Minimap): void {
  const { widthPixels: width } = map;
  context.save();
  context.clearRect(0, 0, width, width);
  context.fillStyle = BACKGROUND;
  context.fillRect(0, 0, width, width);
  // Roads go on past the edge, and the canvas may be larger than the map.
  context.beginPath();
  context.rect(0, 0, width, width);
  context.clip();

  for (const road of map.roads) drawRoad(context, map, road);
  for (const landmark of map.landmarks) drawLandmark(context, map, landmark);
  for (const mark of map.marks ?? []) drawMark(context, map, mark);
  drawPlayer(context, map);
  context.restore();
}

function drawRoad(context: MinimapContext, map: Minimap, road: Road): void {
  const scale = map.widthPixels / map.widthMetres;
  const middle = map.widthPixels / 2;
  const points = road.points.map(({ x, z }) => ({
    x: middle + (x - map.player.x) * scale,
    y: middle + (z - map.player.z) * scale,
  }));
  const lineWidth = Math.max(1, road.width * scale);
  const visible = points.some((end, i) => {
    const start = points[i - 1];
    return start !== undefined && touchesMap(start, end, lineWidth / 2, map.widthPixels);
  });
  if (!visible) return;

  context.beginPath();
  for (const [i, { x, y }] of points.entries()) {
    if (i === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.strokeStyle = ROAD;
  context.lineWidth = lineWidth;
  context.lineCap = "round";
  context.lineJoin = "round";
  context.stroke();
}

interface Pixel {
  readonly x: number;
  readonly y: number;
}

/** True if a line with this half width touches the map, also when both its ends are outside. */
function touchesMap(a: Pixel, b: Pixel, half: number, width: number): boolean {
  if (Math.max(a.x, b.x) < -half || Math.min(a.x, b.x) > width + half) return false;
  if (Math.max(a.y, b.y) < -half || Math.min(a.y, b.y) > width + half) return false;
  // What is left can only miss the map by cutting past a corner. Then all corners are on one side.
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length === 0) return true;
  const sides = [[0, 0], [width, 0], [0, width], [width, width]].map(
    ([x, y]) => ((b.x - a.x) * (y! - a.y) - (b.y - a.y) * (x! - a.x)) / length,
  );
  return Math.min(...sides) <= half && Math.max(...sides) >= -half;
}

function drawLandmark(context: MinimapContext, map: Minimap, landmark: Landmark): void {
  const { x, y, radius, outline } = iconPlace(map, landmark, LANDMARK_RADIUS);
  context.beginPath();
  context.arc(x, y, radius, 0, 2 * Math.PI);
  paint(context, LANDMARK, outline);
}

function drawMark(context: MinimapContext, map: Minimap, mark: Mark): void {
  const { x, y, radius, outline } = iconPlace(map, mark, MARK_RADIUS);
  context.beginPath();
  for (const [i, [right, down]] of SHAPES[mark.kind].entries()) {
    if (i === 0) context.moveTo(x + right * radius, y + down * radius);
    else context.lineTo(x + right * radius, y + down * radius);
  }
  context.closePath();
  paint(context, mark.kind === "home" ? HOME : CAR, outline);
}

/** The middle and the size of an icon. `share` is its radius, in parts of the width of the map. */
function iconPlace(map: Minimap, place: Point, share: number): Pixel & { radius: number; outline: number } {
  const radius = map.widthPixels * share;
  const outline = map.widthPixels * OUTLINE_WIDTH;
  // A slightly smaller map at the same scale, so that the whole icon fits at the edge and
  // still points the right way.
  const rest = 1 - 2 * share;
  const inner = minimapPosition(place, map.player, map.widthPixels * rest, map.widthMetres * rest);
  return { x: inner.x + radius, y: inner.y + radius, radius: radius - outline / 2, outline };
}

function drawPlayer(context: MinimapContext, map: Minimap): void {
  const middle = map.widthPixels / 2;
  const size = (map.widthPixels * ARROW_LENGTH) / 2;
  const sin = Math.sin(map.player.heading);
  const cos = Math.cos(map.player.heading);
  // Forward is up the screen when facing north, and right is to the right.
  const place = (forward: number, right: number): [x: number, y: number] => [
    middle + (forward * sin + right * cos) * size,
    middle + (right * sin - forward * cos) * size,
  ];

  context.beginPath();
  context.moveTo(...place(1, 0));
  context.lineTo(...place(-1, 0.75));
  context.lineTo(...place(-0.55, 0));
  context.lineTo(...place(-1, -0.75));
  context.closePath();
  paint(context, PLAYER, map.widthPixels * OUTLINE_WIDTH);
}

function paint(context: MinimapContext, color: string, outline: number): void {
  context.fillStyle = color;
  context.fill();
  context.strokeStyle = OUTLINE;
  context.lineWidth = outline;
  context.lineJoin = "round";
  context.stroke();
}

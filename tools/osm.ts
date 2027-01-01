import type { Bounds, Point, Surface } from "../src/contracts/world";
import type { RoadData } from "../src/world/map-file";
import { clipLine } from "./geometry.ts";
import { roundToCm, toGame } from "./project.ts";

/** Usual widths in metres, for when the map gives none. They are guesses, not measurements. */
const USUAL_WIDTH: Record<string, number> = {
  primary: 7,
  secondary: 7,
  tertiary: 6,
  unclassified: 5,
  residential: 5,
  living_street: 4,
  service: 3.5,
  track: 3,
  pedestrian: 3,
  footway: 1.5,
  path: 1.5,
  steps: 1.5,
};

const SURFACES: Record<string, Surface> = {
  asphalt: "road",
  paved: "road",
  concrete: "road",
  sett: "calcada",
  cobblestone: "calcada",
  paving_stones: "calcada",
  unpaved: "dirt",
  compacted: "dirt",
  gravel: "dirt",
  ground: "dirt",
  dirt: "dirt",
  grass: "grass",
};

interface Way {
  readonly id: string;
  readonly nodes: string[];
  readonly tags: Map<string, string>;
}

/** Reads the roads from a file exported by openstreetmap.org. */
export function readRoads(xml: string, area: Bounds): RoadData[] {
  const { nodes, ways } = parse(xml);
  return ways.filter((way) => way.tags.has("highway")).flatMap((way) => toRoads(way, nodes, area));
}

function toRoads({ id, nodes: refs, tags }: Way, nodes: Map<string, Point>, area: Bounds): RoadData[] {
  const line = refs.map((ref) => {
    const point = nodes.get(ref);
    if (!point) throw new Error(`Way ${id} uses point ${ref}, which is not in the file`);
    return point;
  });
  const parts = clipLine(line, area).map(withoutRepeats).filter((part) => part.length >= 2);
  if (parts.length === 0) return [];

  if (tags.get("area") === "yes") throw new Error(`Way ${id} is a square, which is not supported yet`);
  const type = tags.get("highway")!;
  const usualWidth = USUAL_WIDTH[type];
  if (usualWidth === undefined) throw new Error(`Way ${id} has an unknown type of road: ${type}`);
  const widthTag = tags.get("width");
  const width = widthTag === undefined ? usualWidth : Number(widthTag.replace(/ ?m$/, ""));
  if (!(width > 0 && width < 50)) throw new Error(`Way ${id} has an unusable width: ${widthTag}`);
  const surfaceTag = tags.get("surface");
  const surface = surfaceTag === undefined ? "road" : SURFACES[surfaceTag];
  if (!surface) throw new Error(`Way ${id} has an unknown surface: ${surfaceTag}`);

  const name = tags.get("name");
  const estimated: ("surface" | "width")[] = [];
  if (surfaceTag === undefined) estimated.push("surface");
  if (widthTag === undefined) estimated.push("width");

  return parts.map((part, i) => ({
    id: i === 0 ? `w${id}` : `w${id}-${i + 1}`,
    ...(name !== undefined && { name }),
    surface,
    width,
    estimated,
    points: part.map(({ x, z }) => [roundToCm(x), roundToCm(z)] as const),
  }));
}

function withoutRepeats(line: readonly Point[]): Point[] {
  return line.filter((p, i) => {
    const before = line[i - 1];
    return !before || Math.hypot(p.x - before.x, p.z - before.z) >= 0.01;
  });
}

/** Only understands the simple XML that openstreetmap.org writes, which saves a library. */
function parse(xml: string): { nodes: Map<string, Point>; ways: Way[] } {
  if (!/<osm[\s>]/.test(xml)) throw new Error("This is not an OpenStreetMap file");
  if (!xml.trimEnd().endsWith("</osm>")) throw new Error("The OpenStreetMap file is not complete");

  const nodes = new Map<string, Point>();
  const ways: Way[] = [];
  let way: Way | undefined;
  for (const [, close, element, text] of xml.matchAll(/<(\/?)(\w+)((?:[^>"]|"[^"]*")*)>/g)) {
    if (element === "way" && close) way = undefined;
    if (close) continue;
    const read = (name: string): string => attribute(element!, text!, name);
    if (element === "node") nodes.set(read("id"), toGame(degrees(read("lon")), degrees(read("lat"))));
    if (element === "way") ways.push((way = { id: read("id"), nodes: [], tags: new Map() }));
    if (element === "nd") way?.nodes.push(read("ref"));
    if (element === "tag") way?.tags.set(read("k"), read("v"));
  }
  return { nodes, ways };
}

/** An empty text would become 0. */
function degrees(text: string): number {
  return text.trim() === "" ? NaN : Number(text);
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

function attribute(element: string, text: string, name: string): string {
  const value = text.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  if (value === undefined) throw new Error(`A <${element}> has no "${name}":${text}`);
  return value.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, decimal, hex, entity) => {
    if (decimal) return String.fromCodePoint(Number(decimal));
    if (hex) return String.fromCodePoint(parseInt(hex, 16));
    return ENTITIES[entity] ?? all;
  });
}

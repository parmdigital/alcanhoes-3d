import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { AREA } from "../../src/world/map-file";
import { readBuildings } from "../../tools/footprints";
import { clipLine, distanceBetween, isInArea } from "../../tools/geometry";
import { readRoads } from "../../tools/osm";
import { toGame } from "../../tools/project";

// Reference: proj4js 2 with EPSG:3763, minus the origin in src/contracts/origin.ts.
test.each([
  ["the village centre", -8.6583, 39.2958, 0.445, -0.434],
  ["north-west corner", -8.6612, 39.2981, -248.233, -257.241],
  ["south-east corner", -8.6554, 39.2935, 249.14, 256.365],
  ["Lisbon", -9.1, 38.7, -38805.772, 65830.309],
])("%s is where an independent map library puts it", (_name, lon, lat, x, z) => {
  const p = toGame(lon, lat);
  expect(Math.abs(p.x - x)).toBeLessThan(0.02);
  expect(Math.abs(p.z - z)).toBeLessThan(0.02);
});

test("latitude and longitude the wrong way around is an error", () => {
  expect(() => toGame(39.2958, -8.6583)).toThrow("Not a place in Portugal");
  expect(() => toGame(NaN, 39)).toThrow("Not a place in Portugal");
});

const points = (...pairs: [number, number][]): Point[] => pairs.map(([x, z]) => ({ x, z }));

test("a line is cut at the edge, and its own points are not changed", () => {
  const line = points([0, 0], [100, 0], [300, 0]);
  const [part, ...others] = clipLine(line, AREA);
  expect(others).toEqual([]);
  expect(part).toEqual(points([0, 0], [100, 0], [250, 0]));
  expect(part![1]).toBe(line[1]);
});

test("a line that leaves and comes back gives two parts", () => {
  const line = points([0, 0], [300, 0], [300, 100], [0, 100]);
  expect(clipLine(line, AREA)).toEqual([points([0, 0], [250, 0]), points([250, 100], [0, 100])]);
  expect(clipLine(points([300, 0], [300, 100]), AREA)).toEqual([]);
});

test("a building that crosses the edge without a corner inside still counts", () => {
  expect(isInArea(points([-300, 240], [300, 240], [300, 260], [-300, 260]), AREA)).toBe(true);
  expect(isInArea(points([260, 0], [270, 0], [270, 10], [260, 10]), AREA)).toBe(false);
});

test("the distance between a road and a building", () => {
  const house = points([0, 0], [10, 0], [10, 10], [0, 10]);
  expect(distanceBetween(points([-5, -3], [15, -3]), house)).toBeCloseTo(3);
  expect(distanceBetween(points([-5, 5], [15, 5]), house)).toBe(0);
  expect(distanceBetween(points([13, 14], [20, 14]), house)).toBeCloseTo(5);
});

// Streets

const NODES = `
  <node id="1" lat="39.2958" lon="-8.6583" user="someone"/>
  <node id="2" lat="39.2962" lon="-8.6583"/>
  <node id="3" lat="39.2962" lon="-8.6573"><tag k="highway" v="crossing"/></node>
  <node id="4" lat="39.3100" lon="-8.6573"/>`;
const way = (id: number, refs: number[], tags: Record<string, string>): string =>
  `<way id="${id}" user="someone">${refs.map((ref) => `<nd ref="${ref}"/>`).join("")}${Object.entries(
    tags,
  )
    .map(([k, v]) => `<tag k="${k}" v="${v}"/>`)
    .join("")}</way>`;
const osm = (...ways: string[]): string => `<?xml version="1.0"?>\n<osm version="0.6">${NODES}${ways.join("\n")}</osm>\n`;
const read = (...ways: string[]) => readRoads(osm(...ways), AREA);

test("a road keeps what the map says and marks what is estimated", () => {
  const [full, bare] = read(
    way(10, [1, 2], { highway: "residential", name: "Rua d&apos;&#193;gua &amp; Sol", surface: "sett", width: "4.5 m" }),
    way(11, [2, 3], { highway: "residential" }),
  );
  expect(full).toMatchObject({ id: "w10", name: "Rua d'Água & Sol", surface: "calcada", width: 4.5, estimated: [] });
  expect(bare).toMatchObject({ id: "w11", surface: "road", width: 5, estimated: ["surface", "width"] });
  expect(bare).not.toHaveProperty("name");
  // Roads that meet share exactly the same point.
  expect(full!.points.at(-1)).toEqual(bare!.points[0]);
  expect(JSON.stringify([full, bare])).not.toContain("someone");
});

test("a road is cut at the edge, and other lines are not roads", () => {
  const roads = read(way(12, [3, 4], { highway: "track" }), way(13, [1, 2], { building: "yes" }));
  expect(roads).toHaveLength(1);
  expect(roads[0]!.points.at(-1)![1]).toBe(-250);
});

test.each([
  ["a web page", "<html></html>", "not an OpenStreetMap file"],
  ["half a download", osm(way(1, [1, 2], { highway: "path" })).slice(0, -30), "not complete"],
  ["a missing point", osm(way(1, [1, 99], { highway: "path" })), "point 99"],
  ["a missing coordinate", osm().replace('lat="39.2958"', ""), '"lat"'],
  ["an empty coordinate", osm().replace('"39.2958"', '""'), "Not a place in Portugal"],
  ["an unknown road type", osm(way(1, [1, 2], { highway: "moat" })), "moat"],
  ["an unknown surface", osm(way(1, [1, 2], { highway: "path", surface: "lava" })), "lava"],
  ["an unusable width", osm(way(1, [1, 2], { highway: "path", width: "wide" })), "wide"],
  ["a square", osm(way(1, [1, 2], { highway: "pedestrian", area: "yes" })), "square"],
])("streets: %s gives a clear error", (_name, xml, message) => {
  expect(() => readRoads(xml, AREA)).toThrow(message);
});

// Buildings

/** A house of about 9 by 11 metres, with its south-west corner at the given place. */
const ring = (lon = -8.6583, lat = 39.2958, size = 0.0001): number[][] => [
  [lon, lat],
  [lon + size, lat],
  [lon + size, lat + size],
  [lon, lat + size],
  [lon, lat],
];
const feature = (coordinates: unknown, type = "Polygon"): string =>
  JSON.stringify({ type: "Feature", properties: { height: -1 }, geometry: { type, coordinates } });

test("buildings in the area are kept, with clean outlines and stable names", async () => {
  const near = feature([ring()]);
  const second = feature([ring(-8.6573)]);
  const far = feature([ring(-8.7)]);
  const buildings = await readBuildings([near, far, second, ""], AREA);
  expect(buildings).toHaveLength(2);
  expect(buildings[0]!.footprint).toHaveLength(4);
  // The order in the download does not matter.
  expect(await readBuildings([second, near], AREA)).toEqual(buildings);
});

test.each([
  ["broken text", "{", "line 2"],
  ["another shape", feature([-8.6583, 39.2958], "Point"), "line 2: Not a polygon"],
  ["no shape", "{}", "line 2: Not a polygon"],
  ["a courtyard", feature([ring(), ring()]), "courtyard"],
  ["a building too small to use", feature([ring(-8.6583, 39.2958, 0.00001)]), "not usable"],
  ["the same building twice", feature([ring(-8.6573)]), "two buildings"],
  ["numbers the wrong way around", feature([ring(39.2958, -8.6583)]), "Not a place in Portugal"],
])("buildings: %s gives a clear error", async (_name, line, message) => {
  await expect(readBuildings([feature([ring(-8.6573)]), line], AREA)).rejects.toThrow(message);
});

import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, test } from "vitest";
import { cleanPhotos } from "../../tools/clean-photos";
import { cleanPhoto, PhotoError } from "../../tools/photo";

// All of these bytes are made up. They have the parts of a JPEG, but show no picture.

const text = (letters: string): number[] => [...letters].map((letter) => letter.charCodeAt(0));
const part = (marker: number, inside: readonly number[]): number[] => {
  const length = inside.length + 2;
  return [0xff, marker, length >> 8, length & 0xff, ...inside];
};
const START = [0xff, 0xd8];
const END = [0xff, 0xd9];
const TABLE = part(0xdb, [0, ...Array.from({ length: 64 }, (_, i) => i + 1)]);
const FRAME = part(0xc0, [8, 0, 16, 0, 16, 1, 1, 0x11, 0]);
const CODES = part(0xc4, [0, 1, ...Array<number>(15).fill(0), 5]);
// With a 0xff that belongs to the picture, and a mark that divides it.
const SCAN = [...part(0xda, [1, 1, 0, 0, 63, 0]), 1, 2, 0xff, 0, 3, 0xff, 0xd0, 4];
const PICTURE = [...TABLE, ...FRAME, ...CODES, ...SCAN];
const JPEG = [...START, ...PICTURE, ...END];

const SECRET = "SECRET 39.29N 8.72W";
/** A photo with these parts before the picture. */
const photo = (...parts: number[][]): Uint8Array => Uint8Array.from([...START, ...parts.flat(), ...PICTURE, ...END]);
const clean = (...parts: number[][]): number[] => [...cleanPhoto(photo(...parts))];

/** An EXIF part as a camera writes it, with the GPS and the camera next to the side. */
function exif(side: number, little: boolean): number[] {
  const number = (value: number, size: number): number[] => {
    const bytes = Array.from({ length: size }, (_, i) => (value >> (8 * i)) & 0xff);
    return little ? bytes : bytes.reverse();
  };
  const entry = (tag: number, type: number, count: number, value: number[]): number[] => [
    ...number(tag, 2), ...number(type, 2), ...number(count, 4), ...value,
  ];
  const list = [
    ...entry(0x010f, 2, SECRET.length, number(50, 4)), // who made the camera
    ...entry(0x0112, 3, 1, [...number(side, 2), 0, 0]),
    ...entry(0x8825, 4, 1, number(50, 4)), // where the GPS is
  ];
  return part(0xe1, [
    ...text("Exif\0\0"), ...text(little ? "II" : "MM"), ...number(42, 2), ...number(8, 4),
    ...number(3, 2), ...list, ...number(0, 4), ...text(SECRET),
  ]);
}
const sideOnly = (side: number): number[] =>
  part(0xe1, [
    ...text("Exif\0\0MM"), 0, 42, 0, 0, 0, 8, 0, 1, 0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, side, 0, 0, 0, 0, 0, 0,
  ]);

function profile(size: number): number[] {
  const bytes = Array.from({ length: size }, (_, i) => i % 251);
  bytes.splice(0, 4, 0, size >> 16, (size >> 8) & 0xff, size & 0xff);
  bytes.splice(36, 4, ...text("acsp"));
  return bytes;
}
const profilePart = (number: number, count: number, bytes: number[]): number[] =>
  part(0xe2, [...text("ICC_PROFILE\0"), number, count, ...bytes]);

test("a photo with nothing hidden stays as it is, byte for byte", () => {
  expect(clean()).toEqual(JPEG);
});

test.each([
  ["a comment", part(0xfe, text(SECRET))],
  ["a small preview", part(0xe0, [...text("JFXX\0"), 0x10, ...JPEG])],
  ["the text of a photo program", part(0xe1, text(`http://ns.adobe.com/xap/1.0/\0${SECRET}`))],
  ["the data of a photo program", part(0xed, text(SECRET))],
  ["more pictures", part(0xe2, text(`MPF\0${SECRET}`))],
  ["an unknown part", part(0xe9, text(SECRET))],
  ["an unknown part with a reserved marker", part(0xf3, text(SECRET))],
  ["an EXIF that cannot be read", part(0xe1, text(`Exif\0\0${SECRET}`))],
])("%s is left out", (_, hidden) => {
  expect(clean(hidden)).toEqual(JPEG);
});

test("also a part between two scans, and everything after the end", () => {
  const middle = [...START, ...PICTURE, ...part(0xfe, text(SECRET)), ...SCAN, ...END];
  const after = [...text(SECRET), ...JPEG];
  const expected = [...START, ...PICTURE, ...SCAN, ...END];
  expect([...cleanPhoto(Uint8Array.from([...middle, ...after]))]).toEqual(expected);
});

test.each([1, 2, 3, 4, 5, 6, 7, 8])("side %i stays, in both byte orders, and nothing else of the EXIF", (side) => {
  const expected = [...START, ...sideOnly(side), ...PICTURE, ...END];
  for (const little of [true, false]) expect(clean(exif(side, little))).toEqual(expected);
});

test("a side that does not exist is left out", () => {
  for (const side of [0, 9]) expect(clean(exif(side, true))).toEqual(JPEG);
});

test("the colour profile stays, also in several pieces and in the wrong order", () => {
  const small = profile(300);
  expect(clean(profilePart(1, 1, small))).toEqual([...START, ...profilePart(1, 1, small), ...PICTURE, ...END]);

  const large = profile(70_000);
  const [first, second] = [large.slice(0, 65_519), large.slice(65_519)];
  const expected = Uint8Array.from([
    ...START, ...profilePart(1, 2, first), ...profilePart(2, 2, second), ...PICTURE, ...END,
  ]);
  const wrongOrder = photo(profilePart(2, 2, second), profilePart(1, 2, first));
  expect(Buffer.compare(cleanPhoto(wrongOrder), expected)).toBe(0);
});

test("what hides in or behind a colour profile is left out", () => {
  const good = profile(300);
  const behind = profilePart(1, 1, [...good, ...text(SECRET)]);
  expect(clean(behind)).toEqual([...START, ...profilePart(1, 1, good), ...PICTURE, ...END]);
  expect(clean(profilePart(1, 1, text(SECRET.repeat(20))))).toEqual(JPEG);
  expect(clean(profilePart(1, 2, good))).toEqual(JPEG); // the other piece is missing
});

test("the note about how the colours are stored stays, without what is behind it", () => {
  const note = [...text("Adobe"), 0, 100, 0, 0, 0, 0, 1];
  const expected = [...START, ...part(0xee, note), ...PICTURE, ...END];
  expect(clean(part(0xee, [...note, ...text(SECRET)]))).toEqual(expected);
});

test.each([
  ["it stops in the middle of a part", [...START, ...PICTURE.slice(0, 30)]],
  ["it stops in the middle of the picture", JPEG.slice(0, -2)],
  ["it has no picture", [...START, ...END]],
  ["there is something else between the parts", [...START, ...text(SECRET), ...PICTURE, ...END]],
  ["a table is too long", [...START, ...part(0xdb, [...TABLE.slice(4), ...text("X")]), ...PICTURE, ...END]],
  ["the frame is too long", [...START, ...part(0xc0, [...FRAME.slice(4), 7]), ...SCAN, ...END]],
])("damaged: %s", (_, bytes) => {
  expect(() => cleanPhoto(Uint8Array.from(bytes))).toThrow(PhotoError);
  expect(() => cleanPhoto(Uint8Array.from(bytes))).toThrow(/damaged/);
});

const HEIC = [0, 0, 0, 24, ...text("ftypheic"), ...text(SECRET)];

test("another kind of file is refused, and HEIC says what to do", () => {
  expect(() => cleanPhoto(Uint8Array.from(HEIC))).toThrow(/HEIC.*save it as JPEG/);
  for (const bytes of [[], [0xff], text("Hello"), [0x89, ...text("PNG")]]) {
    expect(() => cleanPhoto(Uint8Array.from(bytes))).toThrow("It is not a JPEG.");
  }
});

let folder: string;
beforeEach(() => void (folder = mkdtempSync(join(tmpdir(), "photos-"))));
afterEach(() => rmSync(folder, { recursive: true }));

function run(files: Record<string, readonly number[] | Uint8Array>, copies: Record<string, string> = {}): string[] {
  const [from, to] = [join(folder, "private"), join(folder, "reference")];
  mkdirSync(join(from, "more"), { recursive: true });
  mkdirSync(to, { recursive: true });
  for (const [name, bytes] of Object.entries(files)) writeFileSync(join(from, name), Uint8Array.from(bytes));
  for (const [name, words] of Object.entries(copies)) writeFileSync(join(to, name), words);
  const lines: string[] = [];
  cleanPhotos(from, to, (line) => lines.push(line));
  return lines;
}
const read = (...path: string[]): Buffer => readFileSync(join(folder, ...path));

test("the copies are clean and have new names, and the originals stay the same", () => {
  const original = photo(exif(6, true));
  const lines = run({ "IMG_20261224_igreja.jpg": original, "more/b.JPG": JPEG });
  expect(readdirSync(join(folder, "reference"))).toEqual(["photo-001.jpg", "photo-002.jpg"]);
  expect(read("reference", "photo-001.jpg").includes(SECRET)).toBe(false);
  expect([...read("reference", "photo-001.jpg")]).toEqual([...START, ...sideOnly(6), ...PICTURE, ...END]);
  expect([...read("private", "IMG_20261224_igreja.jpg")]).toEqual([...original]);
  expect(readdirSync(join(folder, "private"))).toEqual(["IMG_20261224_igreja.jpg", "more"]);
  expect(lines[0]).toBe("photo-001.jpg comes from IMG_20261224_igreja.jpg");
  expect(lines[1]).toMatch(/^photo-002\.jpg comes from more.b\.JPG$/);
});

test("it never writes over a copy that is there, also in a second run", () => {
  run({ "a.jpg": JPEG }, { "photo-001.jpg": "blurred by hand" });
  run({});
  expect(read("reference", "photo-001.jpg").toString()).toBe("blurred by hand");
  expect(readdirSync(join(folder, "reference"))).toEqual(["photo-001.jpg", "photo-002.jpg", "photo-003.jpg"]);
});

test("a HEIC and a broken file get a message and no copy, and the others go on", () => {
  const lines = run({ "a.heic": HEIC, "b.jpg": JPEG.slice(0, 40), "c.jpg": JPEG });
  expect(readdirSync(join(folder, "reference"))).toEqual(["photo-001.jpg"]);
  expect(lines[0]).toMatch(/^NO COPY of a\.heic\. .*HEIC/);
  expect(lines[1]).toMatch(/^NO COPY of b\.jpg\. .*damaged/);
  expect(lines[2]).toBe("photo-001.jpg comes from c.jpg");
  expect(lines[3]).toMatch(/^1 of 3 files copied/);
});

test("the last line is always the warning about faces and number plates", () => {
  for (const lines of [run({}), run({ "a.jpg": JPEG }), run({ "b.heic": HEIC })]) {
    expect(lines.at(-1)).toMatch(/faces and number plates are still in the copies.*Blur them before Claude/);
  }
  const lines: string[] = [];
  cleanPhotos(join(folder, "missing"), join(folder, "new"), (line) => lines.push(line));
  expect(lines[0]).toMatch(/There are no photos/);
  expect(lines.at(-1)).toMatch(/faces and number plates/);
});

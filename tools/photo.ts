/** The file cannot be cleaned. The message says why, for the human. */
export class PhotoError extends Error {}

// A JPEG is a row of parts. Each starts with 0xff and one of these bytes, its marker.
const START = 0xd8;
const END = 0xd9;
const SCAN = 0xda;
const QUANTIZATION = 0xdb;
const HUFFMAN = 0xc4;
const ARITHMETIC = 0xcc;
const RESTART_INTERVAL = 0xdd;
const EXIF = 0xe1;
const PROFILE = 0xe2;
const ADOBE = 0xee;

const EXIF_NAME = latin("Exif\0\0");
const PROFILE_NAME = latin("ICC_PROFILE\0");
const ADOBE_NAME = latin("Adobe");
const ADOBE_BYTES = 12;
/** What fits in one part after its name and the two numbers of the piece. */
const PROFILE_PIECE = 0xffff - 2 - PROFILE_NAME.length - 2;
const ORIENTATION = 0x0112;

/**
 * The same JPEG without GPS, date, camera, comments, previews or anything else that the picture does
 * not need. It copies only what it knows, so nothing hidden slips through. The picture is not
 * compressed again. The colour profile stays, and so does which side is up.
 */
export function cleanPhoto(bytes: Uint8Array): Uint8Array {
  if (bytes[0] !== 0xff || bytes[1] !== START) throw new PhotoError(whatItIs(bytes));
  const picture: Uint8Array[] = [];
  const profile: Uint8Array[] = [];
  let side: number | undefined;
  let adobe: Uint8Array | undefined;
  let frames = 0;
  let scans = 0;

  for (let at = 2; ; ) {
    if (bytes[at] !== 0xff) throw damaged();
    while (bytes[at + 1] === 0xff) at++; // a part may start with more than one
    const marker = bytes[at + 1];
    if (marker === END) break; // phones put more data after this
    if (marker === undefined || marker < 0xc0 || (marker >= 0xd0 && marker <= START)) throw damaged();
    const length = uint16(bytes, at + 2);
    const end = at + 2 + length;
    if (length < 2 || end > bytes.length) throw damaged();
    const inside = bytes.subarray(at + 4, end);

    if (isFrame(marker)) frames++;
    if (isPicture(marker)) {
      if (!hasRightLength(marker, inside)) throw damaged();
      picture.push(bytes.subarray(at, end));
    } else if (marker === EXIF && startsWith(inside, EXIF_NAME)) {
      side ??= readSide(inside.subarray(EXIF_NAME.length));
    } else if (marker === PROFILE && startsWith(inside, PROFILE_NAME)) {
      profile.push(inside.subarray(PROFILE_NAME.length));
    } else if (marker === ADOBE && startsWith(inside, ADOBE_NAME) && inside.length >= ADOBE_BYTES) {
      // Says how the colours are stored. Some photos turn green or pink without it.
      adobe ??= inside.subarray(0, ADOBE_BYTES);
    }

    at = end;
    if (marker === SCAN) {
      if (frames === 0) throw damaged();
      scans++;
      at = endOfScan(bytes, end);
      picture.push(bytes.subarray(end, at));
    }
  }
  if (frames !== 1 || scans === 0) throw damaged();

  return join([
    Uint8Array.of(0xff, START),
    ...(side === undefined ? [] : [part(EXIF, [EXIF_NAME, exifWithSide(side)])]),
    ...profileParts(profile),
    ...(adobe ? [part(ADOBE, [adobe])] : []),
    ...picture,
    Uint8Array.of(0xff, END),
  ]);
}

function whatItIs(bytes: Uint8Array): string {
  // HEIC, and also videos, say "ftyp" here.
  if (startsWith(bytes.subarray(4), latin("ftyp"))) {
    return "It is not a JPEG. If it is a HEIC photo from an iPhone, save it as JPEG first.";
  }
  return "It is not a JPEG.";
}

function damaged(): PhotoError {
  return new PhotoError("The JPEG is damaged, or of a kind that this tool does not know.");
}

/** The start of the picture: its size and its colours. */
function isFrame(marker: number): boolean {
  return marker >= 0xc0 && marker <= 0xcf && ![HUFFMAN, 0xc8, ARITHMETIC].includes(marker);
}

function isPicture(marker: number): boolean {
  return (
    isFrame(marker) ||
    [QUANTIZATION, HUFFMAN, ARITHMETIC, RESTART_INTERVAL, SCAN].includes(marker)
  );
}

/** False if there is more in this part than it should have, or less. Something may be hidden there. */
function hasRightLength(marker: number, inside: Uint8Array): boolean {
  if (marker === SCAN) return inside.length === 4 + 2 * (inside[0] ?? 0);
  if (marker === RESTART_INTERVAL) return inside.length === 2;
  if (marker === ARITHMETIC) return inside.length % 2 === 0;
  if (isFrame(marker)) return inside.length === 6 + 3 * (inside[5] ?? 0);
  // One or more tables, one after the other.
  let at = 0;
  while (at < inside.length) {
    if (marker === QUANTIZATION) at += inside[at]! >> 4 ? 129 : 65;
    else at += 17 + inside.subarray(at + 1, at + 17).reduce((sum, codes) => sum + codes, 0);
  }
  return at === inside.length;
}

/** The place of the next part, after the compressed picture. */
function endOfScan(bytes: Uint8Array, start: number): number {
  for (let at = bytes.indexOf(0xff, start); at !== -1; at = bytes.indexOf(0xff, at + 1)) {
    const next = bytes[at + 1];
    // 0 means that the 0xff is part of the picture, and the others divide it into pieces.
    const goesOn = next === 0 || (next !== undefined && next >= 0xd0 && next <= 0xd7);
    if (!goesOn) return at;
  }
  throw damaged();
}

/** Which side is up, from 1 to 8, if the EXIF says it. */
function readSide(tiff: Uint8Array): number | undefined {
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  if (tiff.length < 8) return undefined;
  const little = startsWith(tiff, latin("II"));
  if (!little && !startsWith(tiff, latin("MM"))) return undefined;
  const list = view.getUint32(4, little);
  if (list + 2 > tiff.length) return undefined;
  const count = view.getUint16(list, little);
  for (let i = 0; i < count; i++) {
    const entry = list + 2 + i * 12;
    if (entry + 12 > tiff.length) return undefined;
    if (view.getUint16(entry, little) !== ORIENTATION) continue;
    const side = view.getUint16(entry + 8, little);
    return side >= 1 && side <= 8 ? side : undefined;
  }
  return undefined;
}

/** A list with a single thing in it: which side is up. */
function exifWithSide(side: number): Uint8Array {
  const tiff = new DataView(new ArrayBuffer(26));
  tiff.setUint16(0, 0x4d4d); // "MM": the high byte first
  tiff.setUint16(2, 42);
  tiff.setUint32(4, 8); // the list starts here
  tiff.setUint16(8, 1);
  tiff.setUint16(10, ORIENTATION);
  tiff.setUint16(12, 3); // a number of two bytes
  tiff.setUint32(14, 1);
  tiff.setUint16(18, side);
  return new Uint8Array(tiff.buffer);
}

/** Puts the pieces together and divides them again, so that only the profile itself is left. */
function profileParts(pieces: readonly Uint8Array[]): Uint8Array[] {
  const sorted = [...pieces].sort((a, b) => a[0]! - b[0]!);
  const isWhole = sorted.every((piece, i) => piece[0] === i + 1 && piece[1] === sorted.length);
  const all = join(sorted.map((piece) => piece.subarray(2)));
  if (!isWhole || all.length < 128 || !startsWith(all.subarray(36), latin("acsp"))) return [];
  const size = new DataView(all.buffer).getUint32(0);
  if (size < 128 || size > all.length) return [];
  const count = Math.ceil(size / PROFILE_PIECE);
  return Array.from({ length: count }, (_, i) => {
    const piece = all.subarray(i * PROFILE_PIECE, Math.min(size, (i + 1) * PROFILE_PIECE));
    return part(PROFILE, [PROFILE_NAME, Uint8Array.of(i + 1, count), piece]);
  });
}

function part(marker: number, contents: readonly Uint8Array[]): Uint8Array {
  const inside = join(contents);
  const length = inside.length + 2;
  return join([Uint8Array.of(0xff, marker, length >> 8, length & 0xff), inside]);
}

function join(all: readonly Uint8Array[]): Uint8Array {
  const joined = new Uint8Array(all.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const one of all) {
    joined.set(one, at);
    at += one.length;
  }
  return joined;
}

function startsWith(bytes: Uint8Array, start: Uint8Array): boolean {
  return start.every((byte, i) => bytes[i] === byte);
}

function latin(text: string): Uint8Array {
  return Uint8Array.from(text, (letter) => letter.charCodeAt(0));
}

function uint16(bytes: Uint8Array, at: number): number {
  return ((bytes[at] ?? 0) << 8) | (bytes[at + 1] ?? 0);
}

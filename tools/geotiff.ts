/** A picture of numbers on the map. Places are in metres of the DGT grid (EPSG:3763). */
export interface Raster {
  /** The outer corner of the first pixel. */
  readonly west: number;
  readonly north: number;
  readonly pixelSize: number;
  readonly columns: number;
  readonly rows: number;
  /** Row by row: west to east, then north to south. NaN where there is no data. */
  readonly values: Float32Array;
}

const TAG = {
  columns: 256,
  rows: 257,
  bits: 258,
  compression: 259,
  stripOffsets: 273,
  samples: 277,
  stripLengths: 279,
  sampleFormat: 339,
  pixelScale: 33550,
  tiePoint: 33922,
  geoKeys: 34735,
  noData: 42113,
} as const;

/** Only reads the kind of GeoTIFF that the DGT uses for heights, which saves a library. */
export function readGeoTiff(file: Uint8Array): Raster {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  // "II" means that the smallest byte comes first. 42 is the mark of a TIFF.
  if (file.length < 8 || view.getUint16(0, true) !== 0x4949 || view.getUint16(2, true) !== 42) {
    throw new Error("This is not a TIFF file of the expected kind");
  }
  const tags = readTags(view);
  const numbers = (tag: number): number[] => {
    const value = tags.get(tag);
    if (!Array.isArray(value)) throw new Error(`The TIFF file has no tag ${tag}`);
    return value;
  };
  const first = (tag: number): number => numbers(tag)[0]!;

  if (first(TAG.compression) !== 1) throw new Error("Compressed TIFF files are not supported");
  if (first(TAG.bits) !== 32 || first(TAG.sampleFormat) !== 3 || first(TAG.samples) !== 1) {
    throw new Error("Expected one 32-bit decimal number for each pixel");
  }
  // The keys come in groups of four. 3072 is the map grid, and its number comes last.
  const keys = numbers(TAG.geoKeys);
  const grid = keys.findIndex((key, i) => i % 4 === 0 && key === 3072);
  if (grid < 0 || keys[grid + 3] !== 3763) throw new Error("The file is not in the grid EPSG:3763");

  const columns = first(TAG.columns);
  const rows = first(TAG.rows);
  const noData = tags.get(TAG.noData);
  const empty = typeof noData === "string" ? Number.parseFloat(noData) : NaN;
  const values = new Float32Array(columns * rows);
  const lengths = numbers(TAG.stripLengths);
  let i = 0;
  numbers(TAG.stripOffsets).forEach((offset, strip) => {
    const end = offset + lengths[strip]!;
    if (end > file.length) throw new Error("The TIFF file is not complete");
    for (let at = offset; at < end; at += 4) {
      const value = view.getFloat32(at, true);
      values[i++] = value === empty ? NaN : value;
    }
  });
  if (i !== values.length) throw new Error(`Expected ${values.length} heights, not ${i}`);

  const [pixelSize, pixelHeight] = numbers(TAG.pixelScale);
  const [column, row, , west, north] = numbers(TAG.tiePoint);
  if (!pixelSize || pixelSize !== pixelHeight || column !== 0 || row !== 0) {
    throw new Error("The pixels are not square, or the place of the file is not at its corner");
  }
  return { west: west!, north: north!, pixelSize, columns, rows, values };
}

/** Numbers as a list, text as a string. Tags of other types are left out. */
function readTags(view: DataView): Map<number, number[] | string> {
  const tags = new Map<number, number[] | string>();
  const start = view.getUint32(4, true);
  const count = view.getUint16(start, true);
  for (let i = 0; i < count; i++) {
    const entry = start + 2 + i * 12;
    const type = view.getUint16(entry + 2, true);
    const length = view.getUint32(entry + 4, true);
    const size = { 2: 1, 3: 2, 4: 4, 12: 8 }[type];
    if (!size) continue;
    // Short values are in the entry itself. For longer ones it says where they are.
    const at = size * length <= 4 ? entry + 8 : view.getUint32(entry + 8, true);
    const values = Array.from({ length }, (_, n) => {
      const place = at + n * size;
      if (type === 2) return view.getUint8(place);
      if (type === 3) return view.getUint16(place, true);
      if (type === 4) return view.getUint32(place, true);
      return view.getFloat64(place, true);
    });
    tags.set(view.getUint16(entry, true), type === 2 ? String.fromCharCode(...values) : values);
  }
  return tags;
}

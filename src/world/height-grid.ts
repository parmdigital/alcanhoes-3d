/** Heights at regular places on the ground, in metres. */
export interface HeightGrid {
  /** The north-west corner: the smallest x and the smallest z. */
  readonly x: number;
  readonly z: number;
  /** Distance between two neighbours, the same in both directions. */
  readonly spacing: number;
  readonly columns: number;
  readonly rows: number;
  /** Row by row: west to east, then north to south. Do not change it afterwards. */
  readonly heights: ArrayLike<number>;
}

/**
 * Returns the height of the ground as three.js draws it with a PlaneGeometry laid flat: two flat
 * triangles in each square. A smooth blend of the four corners would leave feet above or below it.
 * Outside the grid, it is the height at the nearest edge.
 */
export function createHeightAt(grid: HeightGrid): (x: number, z: number) => number {
  check(grid);
  const { columns, rows, spacing, heights } = grid;
  const height = (column: number, row: number) => heights[row * columns + column]!;

  return (x, z) => {
    // Place in the grid, counted in squares from the north-west corner.
    const east = clamp((x - grid.x) / spacing, columns - 1);
    const south = clamp((z - grid.z) / spacing, rows - 1);
    // The last line of points belongs to the square before it.
    const column = Math.min(Math.floor(east), columns - 2);
    const row = Math.min(Math.floor(south), rows - 2);
    const u = east - column;
    const v = south - row;

    const northEast = height(column + 1, row);
    const southWest = height(column, row + 1);
    // Both triangles share the line from the south-west to the north-east corner, where u + v = 1.
    if (u + v <= 1) {
      const northWest = height(column, row);
      return northWest + u * (northEast - northWest) + v * (southWest - northWest);
    }
    const southEast = height(column + 1, row + 1);
    return southEast + (1 - u) * (southWest - southEast) + (1 - v) * (northEast - southEast);
  };
}

function check({ x, z, spacing, columns, rows, heights }: HeightGrid): void {
  if (!Number.isInteger(columns) || !Number.isInteger(rows) || columns < 2 || rows < 2) {
    throw new RangeError(`A height grid needs at least 2 columns and 2 rows, not ${columns} x ${rows}`);
  }
  if (!Number.isFinite(x) || !Number.isFinite(z) || !Number.isFinite(spacing) || spacing <= 0) {
    throw new RangeError(`Wrong place or spacing of the height grid: x ${x}, z ${z}, spacing ${spacing}`);
  }
  if (heights.length !== columns * rows) {
    throw new RangeError(
      `A height grid of ${columns} x ${rows} needs ${columns * rows} heights, not ${heights.length}`,
    );
  }
  for (let i = 0; i < heights.length; i++) {
    if (!Number.isFinite(heights[i])) {
      const row = Math.floor(i / columns);
      throw new RangeError(`The height at column ${i % columns}, row ${row} is ${heights[i]}`);
    }
  }
}

function clamp(value: number, max: number): number {
  return Math.min(Math.max(value, 0), max);
}

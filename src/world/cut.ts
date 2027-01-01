import type { Point } from "../contracts/world";

/**
 * Cuts an outline along a straight line. `side` is negative on one side of the line, positive on the
 * other, and grows evenly with the distance. An outline with dents can fall into more than two
 * pieces. Without a cut, the only piece is the outline itself.
 */
export function cutOutline(outline: readonly Point[], side: (p: Point) => number): Point[][] {
  // A corner exactly on the line counts as being on the positive side.
  const isPositive = outline.map((p) => side(p) >= 0);

  // The stretches of the outline that stay on one side, each from one crossing to the next.
  const crossings: Point[] = [];
  const chains: { start: number; points: Point[] }[] = [];
  const first = outline.findIndex((_, i) => isPositive[i] !== isPositive.at(i - 1));
  if (first < 0) return [[...outline]];
  for (let n = 0; n < outline.length; n++) {
    const i = (first + n) % outline.length;
    const b = outline[i]!;
    if (isPositive[i] !== isPositive.at(i - 1)) {
      const a = outline.at(i - 1)!;
      const t = side(a) / (side(a) - side(b));
      chains.push({ start: crossings.length, points: [] });
      crossings.push({ x: a.x + t * (b.x - a.x), z: a.z + t * (b.z - a.z) });
    }
    chains.at(-1)!.points.push(b);
  }

  // In their order along the line, the line is inside the outline between the 1st and the 2nd
  // crossing, between the 3rd and the 4th, and so on.
  const spread = (axis: "x" | "z"): number => {
    const values = crossings.map((p) => p[axis]);
    return Math.max(...values) - Math.min(...values);
  };
  const axis = spread("x") > spread("z") ? "x" : "z";
  const order = crossings.map((_, i) => i).sort((a, b) => crossings[a]![axis] - crossings[b]![axis]);
  const partner = new Map(order.map((crossing, i) => [crossing, order[i ^ 1]!]));

  // Follow the outline to a crossing, go along the line to its partner, and so on back to the start.
  const pieces: Point[][] = [];
  const used = new Set<number>();
  for (const { start } of chains) {
    const piece: Point[] = [];
    for (let at = start; !used.has(at); ) {
      used.add(at);
      const end = (at + 1) % crossings.length;
      piece.push(crossings[at]!, ...chains[at]!.points, crossings[end]!);
      at = partner.get(end)!;
    }
    if (piece.length > 0) pieces.push(piece);
  }
  return pieces;
}

import type { Point, Road } from "../contracts/world";

export interface Routes {
  /**
   * The shortest way along the roads, between the places on a road nearest to the two places.
   * A single point if that is the same one for both. Undefined if the roads do not connect them.
   */
  between(from: Point, to: Point): Point[] | undefined;
}

interface Node {
  readonly point: Point;
  readonly links: { readonly to: Node; readonly metres: number }[];
}

/** A straight part of a road, between two points of the data. */
interface Piece {
  readonly a: Node;
  readonly b: Node;
}

/** A place on a road where a route starts or ends. It is not part of the net. */
interface Stop {
  readonly piece: Piece;
  readonly node: Node;
}

/** Call once: it turns the roads into a net of points. Every road works in both directions. */
export function createRoutes(roads: readonly Road[]): Routes {
  const pieces = createNet(roads);
  return {
    between(from, to) {
      const start = nearest(pieces, from);
      const end = nearest(pieces, to);
      return start && end && shortest(start, end);
    },
  };
}

function createNet(roads: readonly Road[]): Piece[] {
  const pieces: Piece[] = [];
  // Roads join only where they share exactly the same point, so the point itself is the key.
  const nodes = new Map<string, Node>();
  const nodeAt = (point: Point): Node => {
    const key = `${point.x},${point.z}`;
    let node = nodes.get(key);
    if (!node) {
      node = { point: { x: point.x, z: point.z }, links: [] };
      nodes.set(key, node);
    }
    return node;
  };

  for (const road of roads) {
    let before: Node | undefined;
    for (const point of road.points) {
      const node = nodeAt(point);
      if (before && before !== node) {
        const metres = distance(before.point, node.point);
        before.links.push({ to: node, metres });
        node.links.push({ to: before, metres });
        pieces.push({ a: before, b: node });
      }
      before = node;
    }
  }
  return pieces;
}

/** On a tie the first one wins, so that the answer is always the same. */
function nearest(pieces: readonly Piece[], place: Point): Stop | undefined {
  let best: { piece: Piece; point: Point } | undefined;
  let bestMetres = Infinity;
  for (const piece of pieces) {
    const point = nearestOnPiece(piece, place);
    const metres = distance(point, place);
    if (metres < bestMetres) {
      best = { piece, point };
      bestMetres = metres;
    }
  }
  if (!best) return undefined;
  const { piece, point } = best;
  const links = [piece.a, piece.b].map((to) => ({ to, metres: distance(point, to.point) }));
  return { piece, node: { point, links } };
}

function nearestOnPiece({ a: { point: a }, b: { point: b } }: Piece, place: Point): Point {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  // Squaring the length of the piece instead would round differently, and miss the end by a hair.
  const along = ((place.x - a.x) * dx + (place.z - a.z) * dz) / (dx * dx + dz * dz);
  // At an end, the point exactly as in the data.
  if (along <= 0) return a;
  if (along >= 1) return b;
  return { x: a.x + along * dx, z: a.z + along * dz };
}

/** Dijkstra's method: always go on from the reached point that is closest to the start. */
function shortest(start: Stop, end: Stop): Point[] | undefined {
  // A piece is straight, so nothing is shorter than staying on it.
  if (start.piece === end.piece) return withoutRepeats([start.node.point, end.node.point]);

  const reached = new Map<Node, { metres: number; before?: Node }>([[start.node, { metres: 0 }]]);
  const open = new Set([start.node]);

  while (open.size > 0) {
    // A village has a few hundred points, so looking at all the open ones is fast enough.
    let current = start.node;
    let metres = Infinity;
    for (const node of open) {
      const soFar = reached.get(node)!.metres;
      if (soFar < metres) {
        current = node;
        metres = soFar;
      }
    }
    if (current === end.node) break;
    open.delete(current);

    // The net does not know the end, so look from the end whether this point leads to it.
    const last = end.node.links
      .filter((link) => link.to === current)
      .map((link) => ({ to: end.node, metres: link.metres }));
    for (const link of [...current.links, ...last]) {
      const total = metres + link.metres;
      if (total < (reached.get(link.to)?.metres ?? Infinity)) {
        reached.set(link.to, { metres: total, before: current });
        open.add(link.to);
      }
    }
  }

  if (!reached.has(end.node)) return undefined;
  const route: Point[] = [];
  for (let node: Node | undefined = end.node; node; node = reached.get(node)?.before) {
    route.push(node.point);
  }
  return withoutRepeats(route.reverse());
}

/** A stop at the end of a piece is in the same place as the next point. Returns copies. */
function withoutRepeats(route: readonly Point[]): Point[] {
  return route
    .filter(({ x, z }, i) => x !== route[i - 1]?.x || z !== route[i - 1]?.z)
    .map(({ x, z }) => ({ x, z }));
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

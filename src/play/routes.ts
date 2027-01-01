import type { Point, Road } from "../contracts/world";

export interface Routes {
  /**
   * The shortest way along the roads, between the road points nearest to the two places.
   * A single point if that is the same one for both. Undefined if the roads do not connect them.
   */
  between(from: Point, to: Point): Point[] | undefined;
}

interface Node {
  readonly point: Point;
  readonly links: { readonly to: Node; readonly metres: number }[];
}

/** Call once: it turns the roads into a net of points. Every road works in both directions. */
export function createRoutes(roads: readonly Road[]): Routes {
  const nodes = createNet(roads);
  return {
    between(from, to) {
      const start = nearest(nodes, from);
      const end = nearest(nodes, to);
      return start && end && shortest(start, end);
    },
  };
}

function createNet(roads: readonly Road[]): Node[] {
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
      }
      before = node;
    }
  }
  return [...nodes.values()];
}

/** On a tie the first one wins, so that the answer is always the same. */
function nearest(nodes: readonly Node[], place: Point): Node | undefined {
  let best: Node | undefined;
  let bestMetres = Infinity;
  for (const node of nodes) {
    const metres = distance(node.point, place);
    if (metres < bestMetres) {
      best = node;
      bestMetres = metres;
    }
  }
  return best;
}

/** Dijkstra's method: always go on from the reached point that is closest to the start. */
function shortest(start: Node, end: Node): Point[] | undefined {
  const reached = new Map<Node, { metres: number; before?: Node }>([[start, { metres: 0 }]]);
  const open = new Set([start]);

  while (open.size > 0) {
    // A village has a few hundred points, so looking at all the open ones is fast enough.
    let current = start;
    let metres = Infinity;
    for (const node of open) {
      const soFar = reached.get(node)!.metres;
      if (soFar < metres) {
        current = node;
        metres = soFar;
      }
    }
    if (current === end) break;
    open.delete(current);

    for (const link of current.links) {
      const total = metres + link.metres;
      if (total < (reached.get(link.to)?.metres ?? Infinity)) {
        reached.set(link.to, { metres: total, before: current });
        open.add(link.to);
      }
    }
  }

  if (!reached.has(end)) return undefined;
  const route: Point[] = [];
  for (let node: Node | undefined = end; node; node = reached.get(node)?.before) {
    route.push({ ...node.point });
  }
  return route.reverse();
}

function distance(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

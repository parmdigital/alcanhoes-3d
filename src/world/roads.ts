import * as THREE from "three";
import type { Point, Road, Surface } from "../contracts/world";

const COLORS: Record<Surface, number> = {
  road: 0x6b6c70,
  calcada: 0xb9b4a7,
  dirt: 0xa08660,
  grass: 0x8a9a5b,
};
const LIFT = 0.03; // above the ground, in metres
const CORNERS_OF_CIRCLE = 16;

/** What is under the feet: the road there, or grass. */
export function surfaceOn(roads: readonly Road[], p: Point): Surface {
  for (const road of roads) {
    for (const [i, end] of road.points.entries()) {
      const start = road.points[i - 1];
      if (start && distanceToSegment(p, start, end) <= road.width / 2) return road.surface;
    }
  }
  return "grass";
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const along = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
  const t = THREE.MathUtils.clamp(along, 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

/** One mesh for each surface. Every road is a strip with round ends, so that bends have no gaps. */
export function drawRoads(roads: readonly Road[], ground: number): THREE.Mesh[] {
  const corners = new Map<Surface, number[]>();
  for (const road of roads) {
    const positions = corners.get(road.surface) ?? [];
    corners.set(road.surface, positions);
    const add = (...points: Point[]): void => {
      for (const p of points) positions.push(p.x, ground + LIFT, p.z);
    };
    const half = road.width / 2;

    for (const [i, b] of road.points.entries()) {
      const around = (corner: number): Point => {
        const angle = (corner / CORNERS_OF_CIRCLE) * 2 * Math.PI;
        return { x: b.x + half * Math.sin(angle), z: b.z + half * Math.cos(angle) };
      };
      for (let c = 0; c < CORNERS_OF_CIRCLE; c++) add(b, around(c), around(c + 1));

      const a = road.points[i - 1];
      if (!a) continue;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      // From the centre line to the right side, looking from a to b.
      const x = (-(b.z - a.z) / length) * half;
      const z = ((b.x - a.x) / length) * half;
      const leftA = { x: a.x - x, z: a.z - z };
      const rightA = { x: a.x + x, z: a.z + z };
      const leftB = { x: b.x - x, z: b.z - z };
      const rightB = { x: b.x + x, z: b.z + z };
      add(leftA, rightA, rightB, leftA, rightB, leftB);
    }
  }

  return [...corners].map(([surface, positions]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    // The offset keeps far roads from flickering through the ground.
    const material = new THREE.MeshStandardMaterial({
      color: COLORS[surface],
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `roads-${surface}`;
    return mesh;
  });
}

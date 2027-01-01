import * as THREE from "three";
import type { Bounds, Collider, LoadWorld, Point, Road, Surface } from "../contracts/world";

/** A small invented village that follows the contract. The real one replaces it at gate G1. */

const HALF_SIZE = 100;
const GRID_STEP = 5;
const bounds: Bounds = { minX: -HALF_SIZE, maxX: HALF_SIZE, minZ: -HALF_SIZE, maxZ: HALF_SIZE };

// Flat in the south, then a 15% climb to the north, then flat again.
// Both ends sit on the grid of the ground mesh, so the drawn ground matches heightAt exactly.
const SLOPE_START_Z = -20;
const SLOPE_END_Z = -80;
const SLOPE = 0.15;
// Not 0, so that code which assumes the ground is at 0 fails here and not in the real village.
const BASE_ALTITUDE = 50;

const roads: readonly Road[] = [
  {
    id: "hill-road",
    name: "Rua da Encosta",
    surface: "road",
    width: 6,
    points: [
      { x: 0, z: HALF_SIZE },
      { x: 0, z: 0 }, // Junction with the flat street.
      { x: 0, z: -HALF_SIZE },
    ],
  },
  {
    id: "flat-street",
    name: "Rua Direita",
    surface: "calcada",
    width: 5,
    points: [
      { x: -HALF_SIZE, z: 0 },
      { x: 0, z: 0 },
      { x: HALF_SIZE, z: 0 },
    ],
  },
];

// x, z, width, depth, wall height, turn in radians
const boxes: readonly (readonly [number, number, number, number, number, number])[] = [
  [-12, 12, 8, 10, 4, 0],
  [12, 12, 10, 8, 6, 0],
  [-30, 10, 9, 9, 3.5, 0.3],
  [32, 12, 12, 7, 4, -0.2],
  [-14, -12, 8, 8, 6, 0],
  [14, -12, 9, 7, 3.5, 0],
  [-12, -40, 8, 10, 4, 0],
  [13, -45, 10, 8, 6, 0.4],
  [-13, -65, 9, 7, 3.5, 0],
  [14, -90, 14, 12, 9, 0],
];

function heightAt(_x: number, z: number): number {
  const climbed = THREE.MathUtils.clamp(SLOPE_START_Z - z, 0, SLOPE_START_Z - SLOPE_END_Z);
  return BASE_ALTITUDE + SLOPE * climbed;
}

function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const along = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
  const t = THREE.MathUtils.clamp(along, 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

function surfaceAt(x: number, z: number): Surface {
  for (const road of roads) {
    for (const [i, end] of road.points.entries()) {
      const start = road.points[i - 1];
      if (start && distanceToSegment({ x, z }, start, end) <= road.width / 2) return road.surface;
    }
  }
  return "grass";
}

/** A flat rectangle cut into small squares and laid over the ground. */
function drape(width: number, depth: number, color: number, lift: number): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(
    width,
    depth,
    Math.ceil(width / GRID_STEP),
    Math.ceil(depth / GRID_STEP),
  );
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.getAttribute("position");
  for (let i = 0; i < position.count; i++) {
    position.setY(i, heightAt(position.getX(i), position.getZ(i)) + lift);
  }
  geometry.computeVertexNormals();
  return new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color }));
}

function createBuilding(index: number): { mesh: THREE.Mesh; collider: Collider } {
  const box = boxes[index];
  if (!box) throw new RangeError(`No mock building ${index}`);
  const [x, z, width, depth, wallHeight, turn] = box;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const corner = (dx: number, dz: number): Point => ({
    x: x + dx * cos + dz * sin,
    z: z - dx * sin + dz * cos,
  });
  const footprint = [
    corner(-width / 2, -depth / 2),
    corner(width / 2, -depth / 2),
    corner(width / 2, depth / 2),
    corner(-width / 2, depth / 2),
  ];
  // Start at the lowest corner, so that no side floats above the slope.
  const ground = footprint.map((p) => heightAt(p.x, p.z));
  const bottom = Math.min(...ground);
  const top = Math.max(...ground) + wallHeight;

  const id = `building-${index + 1}`;
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(width, top - bottom, depth),
    new THREE.MeshStandardMaterial({ color: 0xf2efe6 }),
  );
  mesh.name = id;
  mesh.position.set(x, (bottom + top) / 2, z);
  mesh.rotation.y = turn;
  return { mesh, collider: { id, footprint, bottom, top } };
}

export const loadMockWorld: LoadWorld = async (onProgress) => {
  const object = new THREE.Group();
  object.name = "mock-world";

  const ground = drape(2 * HALF_SIZE, 2 * HALF_SIZE, 0x8a9a5b, 0);
  ground.name = "ground";
  // Lifted a little, and by different amounts, so that the surfaces do not flicker.
  const hillRoad = drape(6, 2 * HALF_SIZE, 0x55565a, 0.04);
  hillRoad.name = "hill-road";
  const flatStreet = drape(2 * HALF_SIZE, 5, 0xb9b4a7, 0.02);
  flatStreet.name = "flat-street";

  const buildings = boxes.map((_, index) => createBuilding(index));
  object.add(ground, hillRoad, flatStreet, ...buildings.map((b) => b.mesh));
  onProgress?.(1);

  return {
    object,
    bounds,
    colliders: buildings.map((b) => b.collider),
    spawnPoints: [
      { id: "start", kind: "player", x: 0, z: 30, heading: 0 },
      { id: "car", kind: "car", x: -20, z: 0, heading: Math.PI / 2 },
    ],
    landmarks: [{ id: "church", name: "Igreja (exemplo)", x: 5, z: -90 }],
    roads,
    heightAt,
    surfaceAt,
    update: () => {}, // Small enough to be loaded whole.
  };
};

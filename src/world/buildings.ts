import * as THREE from "three";
import type { Collider } from "../contracts/world";

const WALL = new THREE.Color(0xeeebe2);
const ROOF = new THREE.Color(0xa9a59c);

/** All buildings as plain blocks with flat roofs, in one mesh: one draw call for the village. */
export function drawBuildings(colliders: readonly Collider[]): THREE.Mesh {
  const positions: number[] = [];
  const colors: number[] = [];
  const add = (color: THREE.Color, ...points: [number, number, number][]): void => {
    for (const point of points) {
      positions.push(...point);
      colors.push(color.r, color.g, color.b);
    }
  };

  for (const { footprint, bottom, top } of colliders) {
    const contour = footprint.map((p) => new THREE.Vector2(p.x, p.z));
    // Either direction is allowed, but the drawn side of a wall depends on it.
    if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();

    contour.forEach((a, i) => {
      const b = contour[(i + 1) % contour.length]!;
      add(WALL, [a.x, bottom, a.y], [a.x, top, a.y], [b.x, top, b.y]);
      add(WALL, [a.x, bottom, a.y], [b.x, top, b.y], [b.x, bottom, b.y]);
    });
    for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(contour, [])) {
      const [a, b, c] = [contour[i!]!, contour[j!]!, contour[k!]!];
      add(ROOF, [a.x, top, a.y], [c.x, top, c.y], [b.x, top, b.y]);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true }));
  mesh.name = "buildings";
  return mesh;
}

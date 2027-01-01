import * as THREE from "three";

/**
 * The same shape with one colour, ready to be joined to others with mergeGeometries. The graphics
 * card then draws them all at once, with one material that has `vertexColors`.
 */
export function colored(shape: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const geometry = shape.index ? shape.toNonIndexed() : shape;
  geometry.deleteAttribute("uv"); // not every shape has them, and nothing uses them
  const { r, g, b } = new THREE.Color(color);
  const { count } = geometry.getAttribute("position");
  const colors = Array.from({ length: count }, () => [r, g, b]).flat();
  return geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
}

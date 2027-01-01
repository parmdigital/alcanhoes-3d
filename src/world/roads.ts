import * as THREE from "three";
import type { Point, Road, Surface } from "../contracts/world";
import { cutAlongGround, type Terrain } from "./terrain";

const COLORS: Record<Surface, number> = {
  road: 0x6b6c70,
  calcada: 0xb9b4a7,
  dirt: 0xa08660,
  grass: 0x8a9a5b,
};
const LIFT = 0.03; // above the ground, in metres
/** Asphalt lies on top of the calçada, so that it stays open where a street comes in. */
const ASPHALT_LIFT = LIFT + 0.01;
/** Wide streets have a strip of calçada on both sides, level with the asphalt and part of the width. */
const WIDE_STREET = 5;
const CALCADA_WIDTH = 0.6;
const CORNERS_OF_CIRCLE = 16;

function hasCalcada({ surface, width }: Pick<Road, "surface" | "width">): boolean {
  return surface === "road" && width >= WIDE_STREET;
}

/** What is under the feet: the road there, the calçada at its side, or grass. */
export function surfaceOn(roads: readonly Road[], p: Point): Surface {
  let beside: Surface = "grass";
  for (const road of roads) {
    for (const [i, end] of road.points.entries()) {
      const start = road.points[i - 1];
      if (!start) continue;
      const toEdge = road.width / 2 - distanceToSegment(p, start, end);
      if (toEdge >= (hasCalcada(road) ? CALCADA_WIDTH : 0)) return road.surface;
      if (toEdge >= 0) beside = "calcada";
    }
  }
  return beside;
}

export function distanceToSegment(p: Point, a: Point, b: Point): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const along = ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz);
  const t = THREE.MathUtils.clamp(along, 0, 1);
  return Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz);
}

/**
 * One mesh for each surface, laid on the ground. Every road is a strip with round ends, so that
 * bends have no gaps.
 */
export function drawRoads(roads: readonly Road[], terrain: Terrain): THREE.Mesh[] {
  const drawn = new Map<Surface, { positions: number[]; normals: number[] }>();
  const strips = roads.flatMap(({ points, width, surface }) => {
    const whole = { points, width, surface };
    if (!hasCalcada(whole)) return [whole];
    return [{ ...whole, surface: "calcada" as const }, { ...whole, width: width - 2 * CALCADA_WIDTH }];
  });
  for (const road of strips) {
    const { positions, normals } = drawn.get(road.surface) ?? { positions: [], normals: [] };
    drawn.set(road.surface, { positions, normals });
    const lift = road.surface === "road" ? ASPHALT_LIFT : LIFT;
    const add = (shape: readonly Point[]): void => {
      for (const piece of cutAlongGround(shape, terrain)) {
        for (let i = 2; i < piece.length; i++) {
          for (const p of [piece[0]!, piece[i - 1]!, piece[i]!]) {
            positions.push(p.x, terrain.heightAt(p.x, p.z) + lift, p.z);
            normals.push(...upFrom(p, terrain));
          }
        }
      }
    };
    const half = road.width / 2;

    for (const [i, b] of road.points.entries()) {
      add(
        Array.from({ length: CORNERS_OF_CIRCLE }, (_, corner) => {
          const angle = (corner / CORNERS_OF_CIRCLE) * 2 * Math.PI;
          return { x: b.x + half * Math.sin(angle), z: b.z + half * Math.cos(angle) };
        }),
      );

      const a = road.points[i - 1];
      if (!a) continue;
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      // From the centre line to the right side, looking from a to b.
      const x = (-(b.z - a.z) / length) * half;
      const z = ((b.x - a.x) / length) * half;
      add([
        { x: a.x - x, z: a.z - z },
        { x: a.x + x, z: a.z + z },
        { x: b.x + x, z: b.z + z },
        { x: b.x - x, z: b.z - z },
      ]);
    }
  }

  return [...drawn].map(([surface, { positions, normals }]) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    // The offset keeps far roads from flickering through the ground, and the calçada from coming
    // through the asphalt. A factor would do that: it lifts very thin triangles far too much.
    const isAsphalt = surface === "road";
    const material = new THREE.MeshLambertMaterial({
      color: COLORS[surface],
      polygonOffset: true,
      polygonOffsetFactor: isAsphalt ? -2 : 0,
      polygonOffsetUnits: isAsphalt ? -40 : -20,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = `roads-${surface}`;
    return mesh;
  });
}

/** The direction straight out of the ground, smoothed so that the light shows no triangles. */
function upFrom({ x, z }: Point, { grid, heightAt }: Terrain): [number, number, number] {
  const d = grid.spacing;
  const up = new THREE.Vector3(
    heightAt(x - d, z) - heightAt(x + d, z),
    2 * d,
    heightAt(x, z - d) - heightAt(x, z + d),
  );
  return up.normalize().toArray();
}

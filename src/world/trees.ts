import * as THREE from "three";
import type { Collider, Point } from "../contracts/world";
import { FOUNDATION } from "./ground-along";
import { LEAVES_START, type TreeData, TRUNK_PART } from "./map-file";
import { createRandom, TRUNK_COLOR, type TreeKind, TREES, treeKind } from "./styles";
import type { Terrain } from "./terrain";

/** Squares behind the camera cost nothing. */
const SQUARE_METRES = 125;
const TRUNK_SIDES = 5;
/** The trunk goes this far into the ground, as a part of the height. */
const ROOT = 0.15;

export interface Tree {
  readonly kind: TreeKind;
  readonly place: Point;
  readonly ground: number;
  readonly height: number;
  readonly radius: number;
  readonly id: string;
  /** Only the trunk is solid. */
  readonly collider: Collider;
}

export function toTrees(data: readonly TreeData[], { heightAt }: Pick<Terrain, "heightAt">): Tree[] {
  return data.map(([x, z, height, radius], i) => {
    const ground = heightAt(x, z);
    const id = `t${i + 1}`;
    const trunk = radius * TRUNK_PART;
    const collider = {
      id,
      footprint: squareAround({ x, z }, trunk),
      bottom: ground - FOUNDATION,
      top: ground + height * LEAVES_START,
    };
    return { kind: treeKind(height), place: { x, z }, ground, height, radius, id, collider };
  });
}

export function squareAround({ x, z }: Point, half: number): Point[] {
  return [
    { x: x - half, z: z - half },
    { x: x + half, z: z - half },
    { x: x + half, z: z + half },
    { x: x - half, z: z + half },
  ];
}

/** One mesh for each kind of tree in each square. Every mesh draws one shape many times. */
export function drawTrees(trees: readonly Tree[]): THREE.InstancedMesh[] {
  const groups = new Map<string, Tree[]>();
  for (const tree of trees) {
    const { x, z } = tree.place;
    const key = `${tree.kind} ${Math.floor(x / SQUARE_METRES)},${Math.floor(z / SQUARE_METRES)}`;
    const group = groups.get(key) ?? [];
    groups.set(key, group);
    group.push(tree);
  }
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const shapes = new Map<TreeKind, THREE.BufferGeometry>();

  return [...groups.values()].map((group) => {
    const { kind } = group[0]!;
    const shape = shapes.get(kind) ?? createShape(kind);
    shapes.set(kind, shape);
    const mesh = new THREE.InstancedMesh(shape, material, group.length);
    mesh.name = "trees";
    const up = new THREE.Vector3(0, 1, 0);
    group.forEach(({ id, place, ground, height, radius }, i) => {
      const random = createRandom(id);
      const turn = new THREE.Quaternion().setFromAxisAngle(up, random() * 2 * Math.PI);
      const size = new THREE.Vector3(radius, height, radius);
      mesh.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(place.x, ground, place.z), turn, size));
      const light = 0.85 + 0.3 * random();
      mesh.setColorAt(i, new THREE.Color(light, light, light));
    });
    mesh.computeBoundingSphere();
    return mesh;
  });
}

/** A tree that is 1 high and has leaves with a radius of 1. */
export function createShape(kind: TreeKind): THREE.BufferGeometry {
  const positions: number[] = [];
  const colors: number[] = [];
  const add = (p: THREE.Vector3, color: THREE.Color): void => {
    positions.push(p.x, p.y, p.z);
    colors.push(color.r, color.g, color.b);
  };

  const bark = new THREE.Color(TRUNK_COLOR);
  const at = (corner: number, y: number): THREE.Vector3 => {
    const angle = (corner / TRUNK_SIDES) * 2 * Math.PI;
    return new THREE.Vector3(TRUNK_PART * Math.sin(angle), y, TRUNK_PART * Math.cos(angle));
  };
  const top = LEAVES_START + 0.1; // inside the leaves
  for (let i = 0; i < TRUNK_SIDES; i++) {
    for (const p of [at(i, -ROOT), at(i + 1, -ROOT), at(i + 1, top), at(i, -ROOT), at(i + 1, top), at(i, top)]) add(p, bark);
  }

  const { leaves, pointed } = TREES[kind];
  const color = new THREE.Color(leaves);
  const middle = (1 + LEAVES_START) / 2;
  const ball = new THREE.IcosahedronGeometry(1, 1).getAttribute("position");
  for (let i = 0; i < ball.count; i++) {
    const p = new THREE.Vector3().fromBufferAttribute(ball, i);
    // The same corner always gets the same bump, so that the leaves stay closed.
    const bump = 0.9 + 0.1 * Math.sin(7 * p.x + 5 * p.y + 11 * p.z);
    const width = bump * (1 - pointed * Math.max(0, p.y));
    // Darker below, as if in the shadow of the leaves above.
    add(
      new THREE.Vector3(p.x * width, middle + p.y * (1 - middle), p.z * width),
      color.clone().multiplyScalar(0.8 + 0.2 * p.y),
    );
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

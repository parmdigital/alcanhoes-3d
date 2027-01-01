import * as THREE from "three";

const DARKEST = 0.4;
/** Above the ground. The streets are drawn 3 cm above it. */
const HEIGHT = 0.06;

/**
 * A soft dark spot on the ground under a person or a car. It costs almost nothing, and without it
 * they seem to float. With more than 2 for `corners`, it is less round. Add it to their model, which stands on the ground and faces north.
 */
export function createBlob(width: number, length: number, corners = 2): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(width, length).rotateX(-Math.PI / 2);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 place;
      void main() {
        place = 2.0 * uv - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 place;
      void main() {
        vec2 parts = pow(abs(place), vec2(${corners.toFixed(1)}));
        float away = pow(parts.x + parts.y, ${(1 / corners).toFixed(3)});
        gl_FragColor = vec4(0.0, 0.0, 0.0, ${DARKEST.toFixed(2)} * (1.0 - smoothstep(0.5, 1.0, away)));
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = "blob";
  mesh.position.y = HEIGHT;
  return mesh;
}

/** Lays the spot along the ground, for a model that always stands upright. */
export function layOnGround(
  blob: THREE.Object3D,
  { x, z, heading }: { readonly x: number; readonly z: number; readonly heading: number },
  heightAt: (x: number, z: number) => number,
): void {
  const reach = 0.4;
  const east = Math.sin(heading) * reach;
  const north = Math.cos(heading) * reach;
  const ahead = heightAt(x + east, z - north) - heightAt(x - east, z + north);
  const right = heightAt(x + north, z + east) - heightAt(x - north, z - east);
  blob.rotation.set(Math.atan2(ahead, 2 * reach), 0, Math.atan2(right, 2 * reach));
}

/** The shadows of the village also fall on this model. It has none of its own, only the spot. */
export function receiveShadows(model: THREE.Object3D): void {
  model.traverse((part) => {
    part.receiveShadow = true;
  });
}

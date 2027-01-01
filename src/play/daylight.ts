import * as THREE from "three";
import { toDate } from "./clock";
import { skyColors } from "./sky-colors";
import { sunPosition } from "./sun";

const SUN_LIGHT = 2.5;
/** The low sun of the evening counts for more than its strength says, as the eye gets used to it. */
const LOW_SUN = 0.7;
/** From the whole sky: in the darkest night, and what is added to it by full day. */
const NIGHT_LIGHT = 0.55;
const DAY_LIGHT = 1.5;
/** The light that comes back from the grass. */
const GROUND = 0x8a9a5b;
/** In the street, the ground begins to fade into the horizon here, and is gone at the second. */
const FOG = { near: 200, far: 900 };
/** From above, in parts of the distance of the camera: the village stays clear, the edge of the ground does not show. */
const FOG_FROM_ABOVE = { near: 1.55, far: 2.4 };

export interface Daylight {
  /** The sky and the lights. Add it to the scene once. */
  readonly object: THREE.Object3D;
  readonly fog: THREE.Fog;
  /** For the shadows. Its light comes from its position to its target. */
  readonly sun: THREE.DirectionalLight;
  /** `distance` is how far the camera is from what it shows, in the view from above only. */
  show(hour: number, distance?: number): void;
}

export function createDaylight(): Daylight {
  const object = new THREE.Group();
  const sun = new THREE.DirectionalLight();
  const sky = new THREE.HemisphereLight(0xffffff, GROUND);
  const dome = createDome();
  const fog = new THREE.Fog(0xffffff, FOG.near, FOG.far);
  object.add(sun, sun.target, sky, dome.object);

  return {
    object,
    fog,
    sun,
    show(hour, distance) {
      const { height, heading } = sunPosition(toDate(hour));
      const colors = skyColors(height);
      // To the sun: x is east and z is south.
      sun.position.set(
        Math.cos(height) * Math.sin(heading),
        Math.sin(height),
        -Math.cos(height) * Math.cos(heading),
      );
      sun.color.setHex(colors.sun);
      sun.intensity = SUN_LIGHT * colors.sunStrength ** LOW_SUN;
      sky.color.copy(tint(colors.horizon));
      sky.intensity = NIGHT_LIGHT + DAY_LIGHT * colors.skyStrength;

      fog.color.setHex(colors.horizon);
      fog.near = distance === undefined ? FOG.near : Math.max(FOG.near, FOG_FROM_ABOVE.near * distance);
      fog.far = distance === undefined ? FOG.far : Math.max(FOG.far, FOG_FROM_ABOVE.far * distance);
      dome.show(colors.top, colors.horizon, colors.sun, sun.position);
      sun.position.add(sun.target.position);
    },
  };
}

/** A soft version of the colour: how dark it is, is already in the strength of the light. */
function tint(hex: number): THREE.Color {
  const color = new THREE.Color(hex);
  color.multiplyScalar(1 / Math.max(color.r, color.g, color.b));
  return color.lerp(new THREE.Color(0xffffff), 0.5);
}

/** The sky: behind everything, and always equally far away. */
function createDome() {
  const uniforms = {
    top: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    sun: { value: new THREE.Color() },
    toSun: { value: new THREE.Vector3() },
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        // Turns with the camera, but does not move with it.
        gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position.z = 0.0; // never too near or too far
      }`,
    fragmentShader: `
      uniform vec3 top;
      uniform vec3 horizon;
      uniform vec3 sun;
      uniform vec3 toSun;
      varying vec3 direction;
      void main() {
        vec3 to = normalize(direction);
        vec3 color = mix(horizon, top, pow(clamp(to.y, 0.0, 1.0), 0.6));
        float near = dot(to, toSun);
        color = mix(color, sun, 0.35 * pow(max(near, 0.0), 60.0) * smoothstep(-0.12, 0.05, toSun.y));
        // A little larger than the real sun, and cut off by the horizon.
        float disc = smoothstep(0.99955, 0.9997, near) * smoothstep(-0.004, 0.002, to.y);
        gl_FragColor = vec4(mix(color, sun * 1.1, disc), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const object = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), material);
  object.name = "sky";
  object.frustumCulled = false;
  object.renderOrder = -1;
  return {
    object,
    show(top: number, horizon: number, sun: number, toSun: THREE.Vector3): void {
      uniforms.top.value.setHex(top);
      uniforms.horizon.value.setHex(horizon);
      uniforms.sun.value.setHex(sun);
      uniforms.toSun.value.copy(toSun);
    },
  };
}

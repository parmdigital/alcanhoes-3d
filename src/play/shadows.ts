import * as THREE from "three";

/** Shadows are drawn this far around the player. They fade away over the last part. */
const RANGE = 80;
const FADE_START = 0.7;
/** The light needs a place to stand, higher than everything that the sun can hit first. */
const LIGHT_DISTANCE = 150;

// Drawing the shadows again costs as much as a third of a picture, so it is only done when the
// player has moved this far, or the sun has turned by `turn` degrees.
const MOVE_METRES = 8;
// `points` is the width of the shadow map. Without detail, there are no shadows at all.
const DETAILS = {
  full: { points: 2048, turn: 0.15, softness: 2 },
  simple: { points: 1024, turn: 0.3, softness: 1.5 },
};
export type ShadowDetail = keyof typeof DETAILS | "off";
/** When the time runs fast, the sun turns that much in every picture. */
const LEAST_SECONDS = 0.1;

const UP = new THREE.Vector3(0, 1, 0);

export interface Shadows {
  /** Turning them on or off takes a moment, because the device then builds its shaders again. */
  setDetail(detail: ShadowDetail): void;
  /**
   * Call for every picture, after the light itself has been set. `around` is the player, or nothing
   * in the view from above, which has no shadows.
   */
  update(seconds: number, around?: { readonly x: number; readonly y: number; readonly z: number }): void;
}

/** Gives the sun shadows, in full detail at first. Add `sun` and its target to the scene, and turn on the shadow map. */
export function createShadows(sun: THREE.DirectionalLight): Shadows {
  fadeAtTheEdge();
  const { shadow } = sun;
  shadow.autoUpdate = false;
  shadow.camera = new THREE.OrthographicCamera(-RANGE, RANGE, RANGE, -RANGE, 1, 2 * LIGHT_DISTANCE);
  shadow.normalBias = 0.03;

  const toSun = new THREE.Vector3();
  const centre = new THREE.Vector3();
  const drawn = { toSun: new THREE.Vector3(), around: new THREE.Vector3(), exists: false };
  let wait = 0;
  let { points, turn } = DETAILS.full;

  function setDetail(detail: ShadowDetail): void {
    sun.castShadow = detail !== "off";
    if (detail === "off") return;
    ({ points, turn } = DETAILS[detail]);
    shadow.mapSize.set(points, points);
    shadow.radius = DETAILS[detail].softness;
    drawn.exists = false;
  }
  setDetail("full");

  return {
    setDetail,
    update(seconds, around) {
      toSun.copy(sun.position).sub(sun.target.position).normalize();
      wait -= seconds;
      // Not with `castShadow`, which would make the device build all its shaders again.
      shadow.intensity = around ? 1 : 0;

      if (sun.castShadow && around && sun.intensity > 0) {
        const moved = drawn.exists ? drawn.around.distanceTo(around) : Infinity;
        const isDue = moved > MOVE_METRES || toSun.angleTo(drawn.toSun) > (turn * Math.PI) / 180;
        if (moved > RANGE / 2 || (isDue && wait <= 0)) {
          drawn.exists = true;
          drawn.around.copy(around);
          drawn.toSun.copy(toSun);
          snap(centre.copy(around), toSun, (2 * RANGE) / points);
          shadow.needsUpdate = true;
          wait = LEAST_SECONDS;
        }
      }
      sun.target.position.copy(centre);
      sun.position.copy(centre).addScaledVector(toSun, LIGHT_DISTANCE);
    },
  };
}

/** Moves a place by less than a point of the shadow map. Otherwise, the edges would shake. */
function snap(place: THREE.Vector3, toSun: THREE.Vector3, point: number): void {
  const right = new THREE.Vector3().crossVectors(UP, toSun).normalize();
  const up = new THREE.Vector3().crossVectors(toSun, right);
  for (const axis of [right, up]) {
    const at = place.dot(axis);
    place.addScaledVector(axis, Math.round(at / point) * point - at);
  }
}

/** three.js ends its shadows with a hard line. This changes its shader, before it is first used. */
function fadeAtTheEdge(): void {
  const END = "return mix( 1.0, shadow, shadowIntensity );";
  const FADE = `float edge = smoothstep( ${FADE_START.toFixed(2)}, 1.0, 2.0 * length( shadowCoord.xyz - 0.5 ) );
			return mix( 1.0, shadow, shadowIntensity * ( 1.0 - edge ) );`;
  const chunks = THREE.ShaderChunk as { shadowmap_pars_fragment: string };
  if (chunks.shadowmap_pars_fragment.includes(FADE)) return;
  // The first one is in the kind of shadow that the game uses.
  chunks.shadowmap_pars_fragment = chunks.shadowmap_pars_fragment.replace(END, FADE);
}

import type { Point, World } from "../contracts/world";
import type { Look, PitchLimits } from "./look";
import type { WalkIntent } from "./walk";

export const START_DISTANCE = 150;
export const MIN_DISTANCE = 25;
export const MAX_DISTANCE = 600;
/** The camera stays this far above the ground. It must be more than the tallest building. */
export const MIN_HEIGHT = 16;
/** Not exactly straight down, because then the camera would not know which way is up. */
export const BIRD_PITCH: PitchLimits = { min: 0.4, max: Math.PI / 2 - 0.01 };

const MOVE_SPEED = 0.5; // parts of the distance per second, so that it feels the same at any zoom
const RUN_FACTOR = 2.5;
const ZOOM_PER_PIXEL = 0.001;
const PIXELS_PER_LINE = 33; // some browsers count the wheel in lines
// As in walk.ts: do not jump after a pause, such as a hidden tab.
const MAX_FRAME = 0.25;

export interface BirdView extends Point {
  readonly y: number;
  /** The place on the ground that the camera looks at. */
  readonly target: Point & { readonly y: number };
  readonly distance: number;
}

/** Looks at the village from above. The player moves the view instead of the person. */
export interface BirdCamera {
  /** Puts this place in the middle. The zoom stays as it was. */
  centre(place: Point): void;
  /** Positive moves away. */
  zoom(pixels: number): void;
  update(seconds: number, intent: WalkIntent, look: Look): BirdView;
}

export function createBirdCamera(world: World): BirdCamera {
  let x = 0;
  let z = 0;
  let distance = START_DISTANCE;

  const moveTo = (place: Point): void => {
    const { minX, maxX, minZ, maxZ } = world.bounds;
    x = Math.min(maxX, Math.max(minX, place.x));
    z = Math.min(maxZ, Math.max(minZ, place.z));
  };

  return {
    centre: moveTo,
    zoom(pixels) {
      const next = distance * Math.exp(pixels * ZOOM_PER_PIXEL);
      distance = Math.min(MAX_DISTANCE, Math.max(MIN_DISTANCE, next));
    },
    update(seconds, intent, look) {
      const push = Math.min(1, Math.hypot(intent.forward, intent.right));
      const direction = look.heading + Math.atan2(intent.right, intent.forward);
      const speed = distance * MOVE_SPEED * (intent.run ? RUN_FACTOR : 1);
      const step = push * speed * Math.min(seconds, MAX_FRAME);
      moveTo({ x: x + Math.sin(direction) * step, z: z - Math.cos(direction) * step });

      const target = { x, y: world.heightAt(x, z), z };
      const flat = Math.cos(look.pitch) * distance;
      const camera = { x: x - Math.sin(look.heading) * flat, z: z + Math.cos(look.heading) * flat };
      const lowest = world.heightAt(camera.x, camera.z) + MIN_HEIGHT;
      const y = Math.max(target.y + Math.sin(look.pitch) * distance, lowest);
      return { ...camera, y, target, distance };
    },
  };
}

/** Calls `zoom` with how far the mouse wheel turned, in pixels. */
export function listenToWheel(
  element: HTMLElement,
  isActive: () => boolean,
  zoom: (pixels: number) => void,
): void {
  element.addEventListener(
    "wheel",
    (event) => {
      if (!isActive()) return;
      event.preventDefault();
      zoom(event.deltaMode === 1 ? event.deltaY * PIXELS_PER_LINE : event.deltaY);
    },
    { passive: false },
  );
}

/** Calls `press` once each time the key goes down. */
export function listenToKey(code: string, press: () => void): void {
  window.addEventListener("keydown", (event) => {
    if (event.code !== code || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    press();
  });
}

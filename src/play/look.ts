const RADIANS_PER_PIXEL = 0.005;
const WALKING_PITCH: PitchLimits = { min: -0.1, max: 1.2 };

/** Where the player looks. */
export interface Look {
  /** Radians clockwise from north, as in the contract. */
  readonly heading: number;
  /** Radians. Positive looks down on the person from above. */
  readonly pitch: number;
}

/** In radians, as in Look. */
export interface PitchLimits {
  readonly min: number;
  readonly max: number;
}

/**
 * Dragging on the element turns the view. The returned object always holds the latest direction.
 * The caller may also turn it. `ignore` says which touches belong to something else, such as the
 * walking stick. While `isPaused`, the finger moves without turning the view.
 */
export function listenToDrag(
  element: HTMLElement,
  heading: number,
  ignore: (event: PointerEvent) => boolean,
  pitch = 0.3,
  limits = WALKING_PITCH,
  isPaused = (): boolean => false,
): { heading: number; pitch: number } {
  const look = { heading, pitch };
  // One finger at a time, or two fingers would turn the view twice as fast.
  let drag: { id: number; x: number; y: number } | undefined;

  element.addEventListener("pointerdown", (event) => {
    if (drag || ignore(event)) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.id) return;
    if (!isPaused()) {
      look.heading += (event.clientX - drag.x) * RADIANS_PER_PIXEL;
      const pitch = look.pitch + (event.clientY - drag.y) * RADIANS_PER_PIXEL;
      look.pitch = Math.min(limits.max, Math.max(limits.min, pitch));
    }
    drag = { id: drag.id, x: event.clientX, y: event.clientY };
  });
  const release = (event: PointerEvent): void => {
    if (event.pointerId === drag?.id) drag = undefined;
  };
  element.addEventListener("pointerup", release);
  element.addEventListener("pointercancel", release);
  element.addEventListener("lostpointercapture", release);
  return look;
}

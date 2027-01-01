const RADIANS_PER_PIXEL = 0.005;
const MIN_PITCH = -0.1;
const MAX_PITCH = 1.2;

/** Where the player looks. */
export interface Look {
  /** Radians clockwise from north, as in the contract. */
  readonly heading: number;
  /** Radians. Positive looks down on the person from above. */
  readonly pitch: number;
}

/**
 * Dragging on the element turns the view. The returned object always holds the latest direction.
 * `ignore` says which touches belong to something else, such as the walking stick.
 */
export function listenToDrag(
  element: HTMLElement,
  heading: number,
  ignore: (event: PointerEvent) => boolean,
): Look {
  const look = { heading, pitch: 0.3 };
  // One finger at a time, or two fingers would turn the view twice as fast.
  let drag: { id: number; x: number; y: number } | undefined;

  element.addEventListener("pointerdown", (event) => {
    if (drag || ignore(event)) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
    element.setPointerCapture(event.pointerId);
  });
  element.addEventListener("pointermove", (event) => {
    if (event.pointerId !== drag?.id) return;
    look.heading += (event.clientX - drag.x) * RADIANS_PER_PIXEL;
    const pitch = look.pitch + (event.clientY - drag.y) * RADIANS_PER_PIXEL;
    look.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch));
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

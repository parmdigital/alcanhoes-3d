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

/** Dragging on the element turns the view. The returned object always holds the latest direction. */
export function listenToDrag(element: HTMLElement, heading: number): Look {
  const look = { heading, pitch: 0.3 };
  element.addEventListener("pointerdown", (event) => element.setPointerCapture(event.pointerId));
  element.addEventListener("pointermove", (event) => {
    if (!element.hasPointerCapture(event.pointerId)) return;
    look.heading += event.movementX * RADIANS_PER_PIXEL;
    const pitch = look.pitch + event.movementY * RADIANS_PER_PIXEL;
    look.pitch = Math.min(MAX_PITCH, Math.max(MIN_PITCH, pitch));
  });
  return look;
}

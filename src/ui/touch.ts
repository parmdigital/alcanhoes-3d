import { intentFromStick, STICK_RADIUS } from "../play/stick";
import type { WalkIntent } from "../play/walk";

/** Where the thumb landed, and how far it has moved since. In CSS pixels. */
export interface StickPosition {
  readonly x: number;
  readonly y: number;
  readonly dx: number;
  readonly dy: number;
}

/** Touches that start on the left half walk. All the others turn the view. */
export function isForStick(event: PointerEvent, element: HTMLElement): boolean {
  return event.pointerType === "touch" && event.clientX < element.clientWidth / 2;
}

/**
 * Walks with the left thumb. `show` is called when the stick changes, with undefined when the
 * thumb is gone. The returned function gives undefined while no thumb is on the stick. When
 * `isTaken`, both fingers zoom: the stick lets go, until a finger comes down again.
 */
export function listenToStick(
  element: HTMLElement,
  show: (stick: StickPosition | undefined) => void,
  isTaken = (): boolean => false,
): () => WalkIntent | undefined {
  let finger: number | undefined;
  let stick: StickPosition | undefined;

  const change = (next: StickPosition | undefined): void => {
    stick = next;
    show(next);
  };
  const release = (): void => {
    if (finger === undefined) return;
    finger = undefined;
    change(undefined);
  };
  const releaseFinger = (event: PointerEvent): void => {
    if (event.pointerId === finger) release();
  };

  element.addEventListener("pointerdown", (event) => {
    if (finger !== undefined || !isForStick(event, element)) return;
    finger = event.pointerId;
    element.setPointerCapture(event.pointerId);
    change({ x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
  });
  element.addEventListener("pointermove", (event) => {
    if (!stick || event.pointerId !== finger) return;
    change({ ...stick, dx: event.clientX - stick.x, dy: event.clientY - stick.y });
  });
  element.addEventListener("pointerup", releaseFinger);
  element.addEventListener("pointercancel", releaseFinger);
  element.addEventListener("lostpointercapture", releaseFinger);
  // A phone call or turning the phone can take the finger away without any of the events above.
  window.addEventListener("blur", release);
  window.addEventListener("orientationchange", release);

  return () => {
    if (isTaken()) release();
    return stick ? intentFromStick(stick.dx, stick.dy) : undefined;
  };
}

/** Draws the stick. On touch screens it rests in the corner, so that players know it is there. */
export function createStickView(parent: HTMLElement): (stick: StickPosition | undefined) => void {
  const base = document.createElement("div");
  const knob = document.createElement("div");
  base.className = "stick";
  knob.className = "stick-knob";
  base.style.width = base.style.height = `${2 * STICK_RADIUS}px`;
  base.append(knob);
  parent.append(base);

  return (stick) => {
    base.classList.toggle("held", stick !== undefined);
    base.style.left = stick ? `${stick.x - STICK_RADIUS}px` : "";
    base.style.top = stick ? `${stick.y - STICK_RADIUS}px` : "";
    const { dx, dy } = stick ?? { dx: 0, dy: 0 };
    // The thumb can go further than the stick.
    const scale = Math.min(1, STICK_RADIUS / Math.max(1, Math.hypot(dx, dy)));
    knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
  };
}

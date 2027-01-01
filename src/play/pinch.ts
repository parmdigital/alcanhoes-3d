// ZOOM_PER_PIXEL in bird.ts: the camera multiplies its distance by exp(pixels * 0.001).
const ZOOM_PER_PIXEL = 0.001;
// Closer than this, a trembling finger would zoom a lot. Real fingers are always further apart.
const MIN_APART = 10; // CSS pixels

/**
 * Calls `zoom` when two fingers move apart or together, in the same pixels as the mouse wheel.
 * Positive moves away. Fingers twice as far apart bring the camera twice as near.
 * The returned function says whether two fingers are zooming now.
 */
export function listenToPinch(
  element: HTMLElement,
  isActive: () => boolean,
  zoom: (pixels: number) => void,
): () => boolean {
  // At most two. They are also followed while not active, so that nothing jumps when it starts.
  const fingers = new Map<number, { x: number; y: number }>();
  let apart = MIN_APART;

  const measure = (): number => {
    const [a, b] = [...fingers.values()];
    return a && b ? Math.max(MIN_APART, Math.hypot(a.x - b.x, a.y - b.y)) : MIN_APART;
  };

  element.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "touch" || fingers.size === 2) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    apart = measure(); // from here, wherever the finger landed
  });
  element.addEventListener("pointermove", (event) => {
    if (!fingers.has(event.pointerId)) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size < 2) return;
    const before = apart;
    apart = measure();
    if (apart !== before && isActive()) zoom(Math.log(before / apart) / ZOOM_PER_PIXEL);
  });

  const release = (event: PointerEvent): void => {
    fingers.delete(event.pointerId);
  };
  element.addEventListener("pointerup", release);
  element.addEventListener("pointercancel", release);
  element.addEventListener("lostpointercapture", release);
  // A phone call or turning the phone can take the fingers away without any of the events above.
  window.addEventListener("blur", () => fingers.clear());
  window.addEventListener("orientationchange", () => fingers.clear());

  return () => fingers.size === 2 && isActive();
}

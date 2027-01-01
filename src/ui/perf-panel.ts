import { createPerfMeter } from "./perf";

const MS_BETWEEN_TEXTS = 250;
// In the order of the text of createPerfMeter. The digits leave room for 9 999 999 triangles.
const PARTS = [
  { label: "fps", digits: 3 },
  { label: "chamadas", digits: 5 }, // draw calls
  { label: "triângulos", digits: 9 },
];

export interface PerfPanel {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** Hidden at first. While hidden it goes on measuring, but does not touch the page. */
  setVisible(visible: boolean): void;
  /**
   * Call once per frame, also while hidden, with the time that `setAnimationLoop` gives. `level` is
   * the name of the level of quality.
   */
  update(timeMs: number, drawCalls: number, triangles: number, level?: string): void;
}

/** One small line that says how fast the game runs. */
export function createPerfPanel(parent: HTMLElement): PerfPanel {
  const element = document.createElement("div");
  element.hidden = true;
  Object.assign(element.style, {
    width: "max-content",
    padding: "2px 6px",
    font: "11px/1.5 ui-monospace, Consolas, Menlo, monospace", // every character is equally wide
    whiteSpace: "pre", // keeps the spaces before short numbers
    color: "#222",
    background: "rgb(255 255 255 / 70%)",
    pointerEvents: "none",
  });
  parent.append(element);

  const meter = createPerfMeter();
  let visible = false;
  let lastFrame: number | undefined;
  let lastText = -Infinity;
  let shown = "";

  return {
    element,
    setVisible(next) {
      if (next === visible) return;
      visible = next;
      element.hidden = !next;
    },
    update(timeMs, drawCalls, triangles, level) {
      // The real time, also after a long pause. The first frame has none, which the meter ignores.
      meter.frame(lastFrame === undefined ? NaN : timeMs - lastFrame, drawCalls, triangles);
      lastFrame = timeMs;

      if (!visible || timeMs - lastText < MS_BETWEEN_TEXTS) return;
      const text = inPortuguese(meter.text()) + (level === undefined ? "" : ` | ${level}`);
      if (text === shown) return;
      element.textContent = shown = text;
      lastText = timeMs;
    },
  };
}

/** Each number gets a fixed number of characters, so that the line never changes its width. */
function inPortuguese(text: string): string {
  const numbers = text.split(" | ").map((part) => part.split(" ")[0]!.replaceAll(",", " "));
  return PARTS.map(({ label, digits }, i) => `${numbers[i]!.padStart(digits)} ${label}`).join(" | ");
}

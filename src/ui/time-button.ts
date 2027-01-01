import { createButton } from "./button";

export interface TimeButton {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** The time now, such as 15:30, and the name of the time that a press goes to. */
  show(now: string, next: string): void;
}

/** Shows the time in the game. It only reports that it was pressed. */
export function createTimeButton(parent: HTMLElement, press: () => void): TimeButton {
  const element = createButton(parent, press);
  Object.assign(element.style, {
    minWidth: "164px", // the same for all texts, and as wide as the button below it
    fontVariantNumeric: "tabular-nums",
  });
  let shown = "";
  return {
    element,
    show(now, next) {
      const text = `${now} → ${next}`;
      if (text === shown) return;
      shown = text;
      element.textContent = text;
      element.setAttribute("aria-label", `São ${now}. Passar para: ${next}`);
    },
  };
}

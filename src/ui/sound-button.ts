import { createButton } from "./button";

export interface SoundButton {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** Call when the sound goes on or off, also when something else did it. */
  show(on: boolean): void;
}

/** A button to turn all sound off and on. It starts as on, and only reports that it was pressed. */
export function createSoundButton(parent: HTMLElement, press: () => void): SoundButton {
  const element = createButton(parent, press);
  element.style.minWidth = "144px"; // the same for both texts
  let shown: boolean | undefined;
  const show = (on: boolean): void => {
    if (on === shown) return;
    shown = on;
    const text = on ? "Desligar som" : "Ligar som";
    element.textContent = text;
    element.setAttribute("aria-label", text);
  };
  show(true);
  return { element, show };
}

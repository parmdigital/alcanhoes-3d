import { createButton } from "./button";

const TEXTS = { enter: "Entrar no carro", leave: "Sair do carro" };

export interface CarButton {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** What the player can do now. Without it, the button is not there. */
  show(action: keyof typeof TEXTS | undefined): void;
}

/** A button to get in and out of the car. `key` is the key that does the same, if there is one. */
export function createCarButton(parent: HTMLElement, press: () => void, key?: string): CarButton {
  const element = createButton(parent, press);
  element.hidden = true;
  let shown: keyof typeof TEXTS | undefined;
  return {
    element,
    show(action) {
      if (action === shown) return;
      shown = action;
      element.hidden = action === undefined;
      if (action) element.textContent = key ? `${TEXTS[action]} (${key})` : TEXTS[action];
    },
  };
}

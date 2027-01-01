import { createButton } from "./button";

export interface ViewButton {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** Call when the view from above opens or closes, also when something else did it. */
  setOpen(open: boolean): void;
}

/** A button to open and close the view from above. It only reports that it was pressed. */
export function createViewButton(parent: HTMLElement, press: () => void): ViewButton {
  const element = createButton(parent, press);
  let shown: boolean | undefined;
  const setOpen = (open: boolean): void => {
    if (open === shown) return;
    shown = open;
    element.textContent = open ? "Voltar à rua" : "Ver de cima";
  };
  setOpen(false);
  return { element, setOpen };
}

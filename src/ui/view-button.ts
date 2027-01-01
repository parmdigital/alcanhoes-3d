// What would otherwise reach the view or the walking stick under the button.
const PRESS_EVENTS = ["pointerdown", "pointermove", "pointerup", "pointercancel", "click"];

export interface ViewButton {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** Call when the view from above opens or closes, also when something else did it. */
  setOpen(open: boolean): void;
}

/** A button to open and close the view from above. It only reports that it was pressed. */
export function createViewButton(parent: HTMLElement, press: () => void): ViewButton {
  const element = document.createElement("button");
  element.type = "button";
  // No `outline` here: the ring of the browser shows the focus, and only for the keyboard.
  Object.assign(element.style, {
    minWidth: "120px", // about the same for both texts
    minHeight: "44px",
    padding: "0 16px",
    border: "0",
    borderRadius: "22px",
    font: "600 15px/1.2 system-ui, sans-serif",
    color: "#222",
    background: "rgb(255 255 255 / 92%)",
    boxShadow: "0 1px 6px rgb(0 0 0 / 45%)",
    cursor: "pointer",
    touchAction: "manipulation", // no zoom on a double tap
    outlineOffset: "2px",
  });

  for (const type of PRESS_EVENTS) {
    element.addEventListener(type, (event) => event.stopPropagation());
  }
  // The mouse gives no focus, also when it is released outside the button and there is no click.
  element.addEventListener("mousedown", (event) => event.preventDefault());
  element.addEventListener("click", () => {
    // Otherwise, the space bar or Enter would press it again while the player walks.
    element.blur();
    press();
  });

  let shown: boolean | undefined;
  const setOpen = (open: boolean): void => {
    if (open === shown) return;
    shown = open;
    element.textContent = open ? "Voltar à rua" : "Ver de cima";
  };
  setOpen(false);
  parent.append(element);
  return { element, setOpen };
}

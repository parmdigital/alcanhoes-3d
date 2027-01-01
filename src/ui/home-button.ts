import { createButton } from "./button";

const ASK = "Voltar ao início";
const CONFIRM = "Carrega outra vez";
/** The second press must come in this time. */
const MS_TO_CONFIRM = 4000;
/** Two presses this close together are one nervous thumb, not a yes. */
const MS_TOO_QUICK = 350;

export interface HomeButton {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  setVisible(visible: boolean): void;
}

/** Calls `goHome` only after a second press, because the way back cannot be undone. */
export function createHomeButton(parent: HTMLElement, goHome: () => void): HomeButton {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let askedAt = 0;

  const element = createButton(parent, () => {
    if (timer === undefined) {
      askedAt = performance.now();
      element.textContent = CONFIRM;
      timer = setTimeout(reset, MS_TO_CONFIRM);
    } else if (performance.now() - askedAt >= MS_TOO_QUICK) {
      reset();
      goHome();
    }
  });
  function reset(): void {
    clearTimeout(timer);
    timer = undefined;
    element.textContent = ASK;
  }
  element.style.minWidth = "164px"; // the same for both texts
  element.hidden = true;
  reset();

  return {
    element,
    setVisible(visible) {
      if (visible !== element.hidden) return;
      element.hidden = !visible;
      if (!visible) reset();
    },
  };
}

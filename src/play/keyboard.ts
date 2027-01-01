import type { WalkIntent } from "./walk";

// Codes name the position of the key, so this also works on keyboards that are not QWERTY.
const FORWARD = ["KeyW", "ArrowUp"];
const BACK = ["KeyS", "ArrowDown"];
const LEFT = ["KeyA", "ArrowLeft"];
const RIGHT = ["KeyD", "ArrowRight"];
const RUN = ["ShiftLeft", "ShiftRight"];

export function intentFromKeys(pressed: ReadonlySet<string>): WalkIntent {
  const held = (codes: readonly string[]): number => (codes.some((c) => pressed.has(c)) ? 1 : 0);
  return {
    forward: held(FORWARD) - held(BACK),
    right: held(RIGHT) - held(LEFT),
    run: held(RUN) === 1,
  };
}

export interface Keyboard {
  walk(): WalkIntent;
  isHeld(code: string): boolean;
}

/** Starts listening to the keyboard. */
export function listenToKeyboard(): Keyboard {
  const pressed = new Set<string>();
  window.addEventListener("keydown", (event) => {
    // Leave shortcuts such as Ctrl+S to the browser.
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    pressed.add(event.code);
    if (event.code.startsWith("Arrow")) event.preventDefault();
  });
  window.addEventListener("keyup", (event) => pressed.delete(event.code));
  // The browser does not report keys released in another window.
  window.addEventListener("blur", () => pressed.clear());
  return { walk: () => intentFromKeys(pressed), isHeld: (code) => pressed.has(code) };
}

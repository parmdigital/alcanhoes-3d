import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createHomeButton, type HomeButton } from "../../src/ui/home-button";

class FakeButton extends EventTarget {
  readonly style: Record<string, string> = {};
  type = "submit";
  textContent = "";
  hidden = false;
  blur(): void {}
}

let button: HomeButton;
let goHome: ReturnType<typeof vi.fn<() => void>>;
beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("document", { createElement: () => new FakeButton() });
  goHome = vi.fn<() => void>();
  button = createHomeButton({ append: () => {} } as unknown as HTMLElement, goHome);
  button.setVisible(true);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const press = () => button.element.dispatchEvent(new Event("click"));
const text = () => button.element.textContent;

test("the first press only asks, and the second one goes", () => {
  press();
  expect(text()).toBe("Carrega outra vez");
  vi.advanceTimersByTime(1000);
  expect(goHome).not.toHaveBeenCalled();
  press();
  expect(goHome).toHaveBeenCalledTimes(1);
  expect(text()).toBe("Voltar ao início");
  // The next time it asks again.
  press();
  expect(goHome).toHaveBeenCalledTimes(1);
});

test("without a second press it forgets the first one", () => {
  press();
  vi.advanceTimersByTime(5000);
  expect(text()).toBe("Voltar ao início");
  press();
  expect(goHome).not.toHaveBeenCalled();
});

test("a nervous double tap does not count as a yes, but a later press does", () => {
  press();
  vi.advanceTimersByTime(150);
  press();
  expect(goHome).not.toHaveBeenCalled();
  vi.advanceTimersByTime(500);
  press();
  expect(goHome).toHaveBeenCalledTimes(1);
});

test("it is hidden at first, and hiding it also forgets the first press", () => {
  const other = createHomeButton({ append: () => {} } as unknown as HTMLElement, goHome);
  expect(other.element.hidden).toBe(true);
  press();
  button.setVisible(false);
  expect(button.element.hidden).toBe(true);
  button.setVisible(true);
  vi.advanceTimersByTime(1000);
  press();
  expect(goHome).not.toHaveBeenCalled();
});

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createCarButton } from "../../src/ui/car-button";

// How a press works is tested in view-button.test.ts: both are the same kind of button.
class FakeButton extends EventTarget {
  readonly style: Record<string, string> = {};
  type = "submit";
  textContent = "";
  hidden = false;
  blur(): void {}
}
beforeEach(() => vi.stubGlobal("document", { createElement: () => new FakeButton() }));
afterEach(() => vi.unstubAllGlobals());
const parent = { append: () => {} } as unknown as HTMLElement;

test("it is there only when the player can do something, and says what", () => {
  const press = vi.fn<() => void>();
  const button = createCarButton(parent, press, "E");
  expect(button.element.hidden).toBe(true);
  button.show("enter");
  expect(button.element).toMatchObject({ hidden: false, textContent: "Entrar no carro (E)" });
  button.show("leave");
  expect(button.element.textContent).toBe("Sair do carro (E)");
  button.element.dispatchEvent(new Event("click"));
  expect(press).toHaveBeenCalledTimes(1);
  button.show(undefined);
  expect(button.element.hidden).toBe(true);
});

test("on a phone it does not name a key", () => {
  const button = createCarButton(parent, () => {});
  button.show("enter");
  expect(button.element.textContent).toBe("Entrar no carro");
});

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createTimeButton } from "../../src/ui/time-button";

class FakeButton extends EventTarget {
  readonly style: Record<string, string> = {};
  readonly attributes = new Map<string, string>();
  writes = 0;
  #text = "";
  get textContent(): string {
    return this.#text;
  }
  set textContent(text: string) {
    this.#text = text;
    this.writes++;
  }
  setAttribute(name: string, value: string): void {
    this.attributes.set(name, value);
  }
  blur(): void {}
}
beforeEach(() => vi.stubGlobal("document", { createElement: () => new FakeButton() }));
afterEach(() => vi.unstubAllGlobals());

test("it shows the time and where a press goes, and reports the press", () => {
  const press = vi.fn<() => void>();
  const { element, show } = createTimeButton({ append: () => {} } as unknown as HTMLElement, press);
  const button = element as unknown as FakeButton;
  show("15:30", "Pôr do sol");
  expect(button.textContent).toBe("15:30 → Pôr do sol");
  expect(button.attributes.get("aria-label")).toBe("São 15:30. Passar para: Pôr do sol");
  // It is called for every frame, so it only touches the page for something new.
  show("15:30", "Pôr do sol");
  expect(button.writes).toBe(1);
  show("15:31", "Pôr do sol");
  expect(button.writes).toBe(2);
  button.dispatchEvent(new Event("click"));
  expect(press).toHaveBeenCalledTimes(1);
});

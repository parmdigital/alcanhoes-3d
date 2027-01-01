import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSoundButton, type SoundButton } from "../../src/ui/sound-button";

/** A small stand-in for a button of the page, which counts how often it changes. */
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
    this.writes++;
  }
  blur(): void {}
}

let button: SoundButton;
let element: FakeButton;
let children: unknown[];
let press: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  vi.stubGlobal("document", { createElement: () => new FakeButton() });
  children = [];
  press = vi.fn<() => void>();
  const parent = { append: (child: unknown) => children.push(child) };
  button = createSoundButton(parent as unknown as HTMLElement, press);
  element = button.element as unknown as FakeButton;
});
afterEach(() => vi.unstubAllGlobals());

function expectText(text: string): void {
  expect(element.textContent).toBe(text);
  expect(element.attributes.get("aria-label")).toBe(text);
}

test("it adds itself to the parent, without a position", () => {
  expect(children).toEqual([button.element]);
  expect(element.style.position).toBeUndefined();
});

test("the text says what a press does, and the width stays the same", () => {
  expectText("Desligar som");
  const width = element.style.minWidth;
  button.show(false);
  expectText("Ligar som");
  expect(element.style.minWidth).toBe(width);
  button.show(true);
  expectText("Desligar som");
});

test("a press is reported once, and does not change the text by itself", () => {
  const { writes } = element;
  element.dispatchEvent(new Event("click"));
  expect(press).toHaveBeenCalledTimes(1);
  expectText("Desligar som");
  expect(element.writes).toBe(writes);
});

test.each([true, false])("show(%s) again does not touch the page", (on) => {
  button.show(on);
  const { writes } = element;
  button.show(on);
  expect(element.writes).toBe(writes);
});

import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createViewButton, type ViewButton } from "../../src/ui/view-button";

/** A small stand-in for a button of the page. */
class FakeButton extends EventTarget {
  readonly style: Record<string, string> = {};
  type = "submit";
  textContent = "";
  blur = vi.fn();
}

let button: ViewButton;
let element: FakeButton;
let children: unknown[];
let press: ReturnType<typeof vi.fn<() => void>>;

beforeEach(() => {
  vi.stubGlobal("document", { createElement: () => new FakeButton() });
  children = [];
  press = vi.fn<() => void>();
  const parent = { append: (child: unknown) => children.push(child) };
  button = createViewButton(parent as unknown as HTMLElement, press);
  element = button.element as unknown as FakeButton;
});
afterEach(() => vi.unstubAllGlobals());

/** Sends an event to the button and returns it, to see what the button did with it. */
function send(type: string) {
  const event = new Event(type, { bubbles: true, cancelable: true });
  const stop = vi.spyOn(event, "stopPropagation");
  element.dispatchEvent(event);
  return { stopped: stop.mock.calls.length > 0, prevented: event.defaultPrevented };
}

test("it adds itself to the parent, without a position, and is large enough for a thumb", () => {
  expect(children).toEqual([button.element]);
  expect(element.type).toBe("button");
  expect(element.style.position).toBeUndefined();
  expect(parseFloat(element.style.minHeight!)).toBeGreaterThanOrEqual(44);
  expect(parseFloat(element.style.minWidth!)).toBeGreaterThanOrEqual(44);
});

test("a click calls the function once, and nothing else does", () => {
  for (const type of ["pointerdown", "mousedown", "pointerup", "pointercancel"]) send(type);
  expect(press).not.toHaveBeenCalled();
  send("click");
  expect(press).toHaveBeenCalledTimes(1);
});

test("the text says what pressing it does", () => {
  expect(element.textContent).toBe("Ver de cima");
  button.setOpen(true);
  expect(element.textContent).toBe("Voltar à rua");
  button.setOpen(false);
  expect(element.textContent).toBe("Ver de cima");
});

test("a click does not change the text by itself: the game decides", () => {
  send("click");
  expect(element.textContent).toBe("Ver de cima");
});

test("after a click the focus goes back to the page", () => {
  send("pointerdown");
  expect(element.blur).not.toHaveBeenCalled();
  send("click");
  expect(element.blur).toHaveBeenCalledTimes(1);
});

test("the mouse does not give it the focus, also when there is no click in the end", () => {
  expect(send("mousedown").prevented).toBe(true);
});

test.each(["pointerdown", "pointermove", "pointerup", "pointercancel", "click"])(
  "%s does not go on to what is under the button",
  (type) => {
    expect(send(type).stopped).toBe(true);
  },
);

test("keys go on to the game, so that V still works", () => {
  expect(send("keydown")).toEqual({ stopped: false, prevented: false });
});

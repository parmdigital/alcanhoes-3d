import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createPerfPanel, type PerfPanel } from "../../src/ui/perf-panel";

/** A small stand-in for an element of the page. It writes down every change. */
class FakeElement {
  readonly style: Record<string, string> = {};
  readonly children: FakeElement[] = [];
  readonly changes: string[] = [];
  #text = "";
  #hidden = false;
  get textContent(): string {
    return this.#text;
  }
  set textContent(text: string) {
    this.#text = text;
    this.changes.push(text);
  }
  get hidden(): boolean {
    return this.#hidden;
  }
  set hidden(hidden: boolean) {
    this.#hidden = hidden;
    this.changes.push(hidden ? "hide" : "show");
  }
  append(...children: FakeElement[]): void {
    this.children.push(...children);
  }
}

let parent: FakeElement;
let panel: PerfPanel;
let element: FakeElement;
let now: number;

beforeEach(() => {
  vi.stubGlobal("document", { createElement: () => new FakeElement() });
  parent = new FakeElement();
  panel = createPerfPanel(parent as unknown as HTMLElement);
  element = panel.element as unknown as FakeElement;
  now = 5000; // the clock of the page does not start with the game
});
afterEach(() => vi.unstubAllGlobals());

/** Steady frames. Each one comes `1 / fps` seconds after the one before. */
function run(fps: number, seconds: number, drawCalls = 143, triangles = 120_000): void {
  for (let i = 0; i < Math.round(fps * seconds); i++) {
    panel.update((now += 1000 / fps), drawCalls, triangles);
  }
}
/** The text without the spaces that only fill the line. */
const text = () => element.textContent.replace(/ +/g, " ").trim();

test("it adds itself to the parent, hidden, without a position, and lets touches through", () => {
  expect(parent.children).toEqual([panel.element]);
  expect(element.hidden).toBe(true);
  expect(element.style.position).toBeUndefined();
  expect(element.style.pointerEvents).toBe("none");
});

test("the first frame has no duration yet", () => {
  panel.setVisible(true);
  panel.update(now, 143, 120_000);
  expect(text()).toBe("-- fps | 143 chamadas | 120 000 triângulos");
});

test("it works out the duration of the frames itself", () => {
  panel.setVisible(true);
  run(60, 3);
  expect(text()).toBe("60 fps | 143 chamadas | 120 000 triângulos");
  run(30, 3);
  expect(text()).toBe("30 fps | 143 chamadas | 120 000 triângulos");
});

test.each([30, 60, 144])("at %i frames per second the text changes at most 4 times per second", (fps) => {
  panel.setVisible(true);
  element.changes.length = 0;
  // Other numbers in every frame, so that there is always something new to show.
  for (let i = 0; i < fps * 5; i++) panel.update((now += 1000 / fps), i, i * 10);
  expect(element.changes.length).toBeLessThanOrEqual(20);
  expect(element.changes.length).toBeGreaterThan(15);
});

test("the same text is not written again", () => {
  panel.setVisible(true);
  run(60, 3);
  element.changes.length = 0;
  run(60, 3);
  expect(element.changes).toEqual([]);
});

test("while hidden it does not touch the page, but goes on measuring", () => {
  element.changes.length = 0;
  run(60, 3);
  expect(element.changes).toEqual([]);
  panel.setVisible(true);
  run(60, 1 / 60); // the very next frame already has the average of the last second
  expect(text()).toContain("60 fps");

  panel.setVisible(false);
  element.changes.length = 0;
  run(30, 3);
  expect(element.changes).toEqual([]);
  panel.setVisible(true);
  run(30, 1 / 30);
  expect(element.hidden).toBe(false);
  expect(text()).toContain("30 fps");
});

test("asking for what it already is changes nothing", () => {
  element.changes.length = 0;
  panel.setVisible(false);
  panel.setVisible(true);
  panel.setVisible(true);
  expect(element.changes).toEqual(["show"]);
});

test("a long pause is not hidden or shortened", () => {
  panel.setVisible(true);
  run(60, 3);
  panel.update((now += 4000), 143, 120_000);
  expect(text()).toMatch(/^0 fps/); // one frame in 4 seconds
  run(60, 0.3);
  // 18 quick frames and the pause: 19 frames in 4.3 seconds.
  expect(text()).toMatch(/^4 fps/);
  run(60, 1.5);
  expect(text()).toMatch(/^60 fps/);
});

test("the line always has the same number of characters, in a font where all are equally wide", () => {
  panel.setVisible(true);
  const lengths = new Set<number>();
  for (const [fps, calls, triangles] of [[5, 0, 0], [60, 87, 950], [144, 1234, 9_999_999]] as const) {
    run(fps, 2, calls, triangles);
    lengths.add(element.textContent.length);
  }
  expect(lengths.size).toBe(1);
  expect(element.style.font).toContain("monospace");
  expect(element.style.whiteSpace).toBe("pre");
});

test("the level of quality comes last, and a new one is shown", () => {
  panel.setVisible(true);
  panel.update(now, 143, 120_000, "alto");
  expect(text()).toBe("-- fps | 143 chamadas | 120 000 triângulos | alto");
  panel.update((now += 1000), 143, 120_000, "médio");
  expect(text()).toMatch(/médio$/);
});

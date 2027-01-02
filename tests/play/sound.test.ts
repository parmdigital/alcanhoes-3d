import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { createSound } from "../../src/play/sound";

/** A value that only writes down where it is going. */
class FakeParam {
  value = 1;
  target: number | undefined;
  calls = 0;
  setTargetAtTime(target: number, _start: number, soft: number): void {
    expect(soft).toBeGreaterThan(0);
    this.target = target;
    this.calls++;
  }
}
class FakeNode {
  readonly gain = new FakeParam();
  readonly pan = new FakeParam();
  readonly playbackRate = new FakeParam();
  buffer: { length: number } | undefined;
  loop = false;
  started = false;
  to: unknown;
  connect<T>(to: T): T {
    this.to = to;
    return to;
  }
  start(): void {
    this.started = true;
  }
}

function create(stored: string | null = null) {
  const sources: FakeNode[] = [];
  const gains: FakeNode[] = [];
  const context = {
    sampleRate: 8000,
    state: "suspended",
    currentTime: 0,
    destination: "speaker",
    createGain: () => gains[gains.push(new FakeNode()) - 1]!,
    createStereoPanner: () => new FakeNode(),
    createBufferSource: () => sources[sources.push(new FakeNode()) - 1]!,
    createBuffer: (_: number, length: number) => ({ length, getChannelData: () => new Float32Array(length) }),
    resume: vi.fn(async () => void (context.state = "running")),
    suspend: vi.fn(async () => void (context.state = "suspended")),
  };
  const page = Object.assign(new EventTarget(), { hidden: false });
  const store = { read: () => stored, write: vi.fn<(value: string) => void>() };
  const sound = createSound(context as unknown as AudioContext, page as unknown as Document, store);
  const hide = (hidden: boolean): void => {
    page.hidden = hidden;
    page.dispatchEvent(new Event("visibilitychange"));
  };
  const frame = (more: object = {}) => sound.frame({ seconds: 0, hour: 15.5, step: undefined, carSpeed: undefined, bell: { volume: 1, side: 0 }, ...more });
  return { sound, context, page, store, hide, frame, sources, master: gains[0]!, engine: sources[0]! };
}
const wish = (page: EventTarget, type = "pointerup") => page.dispatchEvent(new Event(type));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

test.each(["pointerup", "click", "keydown"])("it is silent until the first %s", (type) => {
  const { context, page, frame, sources } = create();
  frame({ step: "road" });
  expect(context.resume).not.toHaveBeenCalled();
  expect(sources).toHaveLength(1); // the engine, which waits
  wish(page, type);
  expect(context.state).toBe("running");
  frame({ step: "road" });
  expect(sources).toHaveLength(2);
  expect(sources[1]!.started).toBe(true);
});

test("the button silences everything at once, and then lets the device rest", () => {
  const { sound, context, page, master, store } = create();
  wish(page);
  sound.toggle();
  expect(sound.isOn).toBe(false);
  expect(master.gain.target).toBe(0);
  expect(master.to).toBe("speaker");
  expect(store.write).toHaveBeenLastCalledWith("off");
  vi.advanceTimersByTime(500);
  expect(context.state).toBe("suspended");
  wish(page); // another touch does not bring it back
  expect(context.state).toBe("suspended");
  sound.toggle();
  expect(master.gain.target).toBe(1);
  expect(context.state).toBe("running");
  expect(store.write).toHaveBeenLastCalledWith("on");
});

test("two quick presses leave the sound on", () => {
  const { sound, context, page } = create();
  wish(page);
  sound.toggle();
  sound.toggle();
  vi.advanceTimersByTime(500);
  expect(context.state).toBe("running");
});

test("it remembers that it was off", () => {
  const { sound, context, page, master } = create("off");
  expect(sound.isOn).toBe(false);
  expect(master.gain.value).toBe(0);
  wish(page);
  expect(context.resume).not.toHaveBeenCalled();
});

test("a hidden tab is silent, and comes back only if the sound was on", () => {
  const { sound, context, page, hide } = create();
  wish(page);
  hide(true);
  expect(context.state).toBe("suspended");
  hide(false);
  expect(context.state).toBe("running");
  sound.toggle();
  vi.advanceTimersByTime(500);
  hide(true);
  hide(false);
  expect(context.state).toBe("suspended");
});

test("the engine is heard only in the car, and is higher and louder when it is faster", () => {
  const { page, frame, engine } = create();
  const gain = engine.to as FakeNode;
  expect(engine.loop).toBe(true);
  expect(gain.gain.value).toBe(0);
  wish(page);
  const at = (carSpeed: number | undefined) => {
    frame({ carSpeed });
    return { height: engine.playbackRate.target!, loud: gain.gain.target! };
  };
  const still = at(0);
  const slow = at(5);
  const fast = at(14);
  expect(still.loud).toBeGreaterThan(0);
  expect(slow.height).toBeGreaterThan(still.height);
  expect(fast.height).toBeGreaterThan(slow.height);
  expect(fast.loud).toBeGreaterThan(still.loud);
  expect(at(-5)).toEqual(slow);
  const { calls } = gain.gain;
  at(-5);
  expect(gain.gain.calls).toBe(calls);
  expect(at(undefined).loud).toBe(0);
});

test("everything goes through the button: no sound reaches the speaker by another way", () => {
  const { page, frame, sources, master } = create();
  wish(page);
  frame({ step: "grass", hour: 8.9999 });
  for (let i = 0; i < 200; i++) frame({ seconds: 1, hour: 9 + i / 10000 }); // a bell and birds
  expect(sources.length).toBeGreaterThan(20);
  for (const source of sources) {
    let node: unknown = source;
    while (node instanceof FakeNode && node !== master) node = node.to;
    expect(node).toBe(master);
  }
});

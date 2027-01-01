import { expect, test, vi } from "vitest";
import type { Surface } from "../../src/contracts/world";
import { createStepPlayer, makeStepSounds, type StepSounds } from "../../src/play/step-player";
import { footstepSound } from "../../src/play/step-sound";

const SURFACES: readonly Surface[] = ["road", "calcada", "grass", "dirt"];

class FakeBuffer {
  readonly #samples: Float32Array;
  constructor(
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.#samples = new Float32Array(length);
  }
  getChannelData(): Float32Array {
    return this.#samples;
  }
}

/** A small stand-in for the sound of the browser. It writes down what starts, and where. */
function createContext(sampleRate = 8000) {
  const played: { sound: unknown; output: unknown }[] = [];
  const made: FakeBuffer[] = [];
  const context = {
    sampleRate,
    state: "running",
    resume: vi.fn(),
    createBuffer(_channels: number, length: number, rate: number) {
      const buffer = new FakeBuffer(length, rate);
      made.push(buffer);
      return buffer;
    },
    createBufferSource() {
      let output: unknown;
      return {
        buffer: undefined as unknown,
        connect(node: unknown) {
          output = node;
        },
        start() {
          played.push({ sound: this.buffer, output });
        },
      };
    },
  };
  return { context, played, made, audio: context as unknown as AudioContext };
}

const output = {} as AudioNode;

test.each(SURFACES)("%s plays its own sounds into the given node", (surface) => {
  const { audio, played } = createContext();
  const sounds = makeStepSounds(audio);
  const player = createStepPlayer(audio, output, sounds);
  for (let i = 0; i < 200; i++) player.play(surface);
  expect(played).toHaveLength(200);
  expect(played.every((step) => step.output === output)).toBe(true);
  // All of its sounds are used, and no others.
  expect(new Set(played.map(({ sound }) => sound))).toEqual(new Set(sounds[surface]));
});

test.each([44100, 48000])("the samples are footsteps at the %i Hz of the context", (rate) => {
  const { audio } = createContext(rate);
  const sounds = makeStepSounds(audio);
  for (const surface of SURFACES) {
    expect(sounds[surface].length).toBeGreaterThanOrEqual(3);
    for (const [seed, sound] of sounds[surface].entries()) {
      expect(sound.sampleRate).toBe(rate);
      expect(sound.getChannelData(0)).toEqual(footstepSound(surface, rate, seed));
    }
    const different = new Set(sounds[surface].map((sound) => sound.getChannelData(0).join()));
    expect(different.size).toBe(sounds[surface].length);
  }
});

test("a surface never plays the same sound twice in a row, also with another one between", () => {
  const { audio, played } = createContext();
  const player = createStepPlayer(audio, output);
  const last = new Map<Surface, unknown>();
  for (let i = 0; i < 1000; i++) {
    const surface = SURFACES[Math.floor(Math.random() * SURFACES.length)]!;
    player.play(surface);
    const { sound } = played.at(-1)!;
    expect(sound).not.toBe(last.get(surface));
    last.set(surface, sound);
  }
});

test("the samples are made only once, before the first step", () => {
  const { audio, made } = createContext();
  const player = createStepPlayer(audio, output);
  const before = made.length;
  for (let i = 0; i < 100; i++) for (const surface of SURFACES) player.play(surface);
  expect(made).toHaveLength(before);
});

test("steps before the context runs are lost, and it does not start the context", () => {
  const { audio, context, played } = createContext();
  const player = createStepPlayer(audio, output);
  for (const state of ["suspended", "interrupted", "closed"]) {
    context.state = state;
    for (let i = 0; i < 10; i++) player.play("road");
  }
  expect(played).toHaveLength(0);
  expect(context.resume).not.toHaveBeenCalled();

  context.state = "running";
  expect(played).toHaveLength(0);
  player.play("road");
  expect(played).toHaveLength(1);
});

test("other sounds can take the place of the provisional ones, even one or none", () => {
  const { audio, played, made } = createContext();
  const only = {} as AudioBuffer;
  const sounds: StepSounds = { road: [only], calcada: [], grass: [], dirt: [] };
  const player = createStepPlayer(audio, output, sounds);
  player.play("road");
  player.play("road");
  player.play("grass");
  expect(played.map(({ sound }) => sound)).toEqual([only, only]);
  expect(made).toHaveLength(0);
});

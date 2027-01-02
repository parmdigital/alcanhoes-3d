import type { Surface } from "../contracts/world";
import { type Ambient, createAmbience } from "./ambience";
import type { Heard } from "./bell";
import { bellSound, birdSound, cricketSound, engineSound } from "./made-sounds";
import { createStepPlayer } from "./step-player";

const VOLUMES = { steps: 0.35, engine: 0.22, bird: 0.1, cricket: 0.04, bell: 0.6 };
/** The engine sounds this many times higher at FAST metres per second. */
const HIGHEST = 2.8;
const FAST = 14;
/** Seconds. Any change is made so gradually that it does not click. */
const SOFT = { mute: 0.015, engine: 0.12 };
const MUTE_MS = 120;
/** Samples per second. Enough for low sounds, and made in half the time. */
const LOW_RATE = 22050;
const STORED = "alcanhoes-sound";
/** What a browser accepts as a wish to hear something. */
const WISHES = ["pointerup", "click", "keydown"];

export interface SoundFrame {
  readonly seconds: number;
  /** On the clock of the village. */
  readonly hour: number;
  /** The ground under a foot that lands in this picture. */
  readonly step: Surface | undefined;
  /** Of the car, in metres per second. Nothing if it should not be heard. */
  readonly carSpeed: number | undefined;
  /** How the bell would sound where the player is. */
  readonly bell: Heard;
}

export interface Sound {
  readonly isOn: boolean;
  toggle(): void;
  /** Call for every picture. */
  frame(state: SoundFrame): void;
}

/**
 * All the sound of the game. Create it while the game loads, because it makes its sounds then. It
 * starts at the first touch or key, is silent in a hidden tab, and remembers that it was turned off.
 */
export function createSound(context: AudioContext, page: Document = document, store = openStore()): Sound {
  let isOn = store.read() !== "off";
  const master = context.createGain();
  master.gain.value = isOn ? 1 : 0;
  master.connect(context.destination);

  const volume = (value: number): GainNode => {
    const gain = context.createGain();
    gain.gain.value = value;
    gain.connect(master);
    return gain;
  };
  const buffer = (make: (sampleRate: number) => Float32Array, rate = context.sampleRate): AudioBuffer => {
    const samples = make(rate);
    const result = context.createBuffer(1, samples.length, rate);
    result.getChannelData(0).set(samples);
    return result;
  };
  const ambient: Record<Ambient, readonly AudioBuffer[]> = {
    bird: [0, 1, 2, 3, 4, 5].map((variant) => buffer((rate) => birdSound(rate, variant))),
    cricket: [0, 1, 2].map((variant) => buffer((rate) => cricketSound(rate, variant))),
    bell: [buffer(bellSound, LOW_RATE)],
  };
  const steps = createStepPlayer(context, volume(VOLUMES.steps));
  const engine = createEngine(context, volume(VOLUMES.engine), buffer(engineSound, LOW_RATE));

  const ambience = createAmbience((sound, loud, side) => {
    const choice = ambient[sound];
    const source = context.createBufferSource();
    source.buffer = choice[Math.floor(Math.random() * choice.length)]!;
    const gain = context.createGain();
    gain.gain.value = loud * VOLUMES[sound];
    const pan = context.createStereoPanner();
    pan.pan.value = side;
    source.connect(gain).connect(pan).connect(master);
    source.start();
  });

  const mayRun = (): boolean => isOn && !page.hidden;
  const ignore = (): void => {}; // it was not a wish after all, and the next one comes soon
  function wake(): void {
    if (mayRun() && context.state !== "running") context.resume().catch(ignore);
  }
  function rest(): void {
    if (!mayRun() && context.state === "running") context.suspend().catch(ignore);
  }
  // Also after the first time: a phone call, for example, stops the sound.
  for (const wish of WISHES) page.addEventListener(wish, wake, { capture: true });
  page.addEventListener("visibilitychange", () => {
    wake();
    rest();
  });

  return {
    get isOn() {
      return isOn;
    },
    toggle() {
      isOn = !isOn;
      store.write(isOn ? "on" : "off");
      master.gain.setTargetAtTime(isOn ? 1 : 0, context.currentTime, SOFT.mute);
      wake();
      setTimeout(rest, MUTE_MS); // when it is silent
    },
    frame({ seconds, hour, step, carSpeed, bell }) {
      if (context.state !== "running") return;
      if (step) steps.play(step);
      engine.show(carSpeed);
      ambience.frame(seconds, hour, bell);
    },
  };
}

/** One sound that goes on forever, and is higher and louder when the car is faster. */
function createEngine(context: AudioContext, output: AudioNode, sound: AudioBuffer) {
  const source = context.createBufferSource();
  source.buffer = sound;
  source.loop = true;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(gain).connect(output);
  source.start();
  let shown: number | undefined;
  return {
    show(speed: number | undefined): void {
      if (speed === shown) return;
      shown = speed;
      const fast = Math.min(1, Math.abs(speed ?? 0) / FAST);
      const now = context.currentTime;
      if (speed !== undefined) source.playbackRate.setTargetAtTime(1 + (HIGHEST - 1) * fast, now, SOFT.engine);
      gain.gain.setTargetAtTime(speed === undefined ? 0 : 0.5 + 0.5 * fast, now, SOFT.engine);
    },
  };
}

/** Some browsers keep nothing, or not for everyone. Then the sound is on at the next visit. */
function openStore() {
  return {
    read(): string | null {
      try {
        return localStorage.getItem(STORED);
      } catch {
        return null;
      }
    },
    write(value: string): void {
      try {
        localStorage.setItem(STORED, value);
      } catch {
        // Not important enough to tell the player.
      }
    },
  };
}

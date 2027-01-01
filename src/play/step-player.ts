import type { Surface } from "../contracts/world";
import { footstepSound } from "./step-sound";

/** A few sounds for each surface, all of the same kind of step. */
export type StepSounds = Readonly<Record<Surface, readonly AudioBuffer[]>>;

export interface StepPlayer {
  /** Plays one step now. Does nothing while the context is not running. */
  play(surface: Surface): void;
}

const SOUNDS_PER_SURFACE = 5;

/** Provisional sounds, without recordings. Recorded ones can take their place in the player. */
export function makeStepSounds(context: BaseAudioContext): StepSounds {
  const make = (surface: Surface): AudioBuffer[] =>
    Array.from({ length: SOUNDS_PER_SURFACE }, (_, seed) => {
      const samples = footstepSound(surface, context.sampleRate, seed);
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.getChannelData(0).set(samples);
      return buffer;
    });
  return {
    road: make("road"),
    calcada: make("calcada"),
    grass: make("grass"),
    dirt: make("dirt"),
  };
}

/** Call once: it makes all the sounds now. It never starts the context. */
export function createStepPlayer(
  context: BaseAudioContext,
  output: AudioNode,
  sounds: StepSounds = makeStepSounds(context),
): StepPlayer {
  const last = new Map<Surface, AudioBuffer>();
  return {
    play(surface) {
      // A browser blocks sound until the first touch, and would then play all the steps together.
      if (context.state !== "running") return;
      const all = sounds[surface];
      // The same sound twice in a row sounds like a machine. If there is only one, there is no choice.
      const others = all.filter((sound) => sound !== last.get(surface));
      const choice = others.length > 0 ? others : all;
      const sound = choice[Math.floor(Math.random() * choice.length)];
      if (!sound) return;
      last.set(surface, sound);
      const source = context.createBufferSource();
      source.buffer = sound;
      source.connect(output);
      source.start();
    },
  };
}

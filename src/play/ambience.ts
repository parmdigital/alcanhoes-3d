import type { Heard } from "./bell";

export type Ambient = "bird" | "cricket" | "bell";

/** `volume` goes from 0 to 1, and `side` from -1 (left) to 1 (right). */
export type PlayAmbient = (sound: Ambient, volume: number, side: number) => void;

/** Average seconds between two sounds, from one hour of the day to another. */
const SINGERS = [
  { sound: "bird", from: 6.5, to: 11, every: 3.5 },
  { sound: "bird", from: 11, to: 19.5, every: 8 },
  { sound: "cricket", from: 20, to: 24, every: 0.9 },
  { sound: "cricket", from: 0, to: 6, every: 0.9 },
] as const;
/** The bell strikes once at each full hour between these two. */
const BELL = { from: 7, to: 22 };
/** In one picture, the time only moves further than this when the player jumps to another hour. */
const JUMP_HOURS = 0.005;

/** Decides when a bird, a cricket or the bell sounds. It plays nothing itself. */
export function createAmbience(play: PlayAmbient, random: () => number = Math.random) {
  let last: number | undefined;
  let isJumping = false;
  return {
    /** Call for every picture, with the time on the clock of the village, and how the bell would sound now. */
    frame(seconds: number, hour: number, bell: Heard): void {
      const moved = last === undefined ? 0 : (hour - last + 24) % 24;
      const before = last;
      last = hour;
      // The last step of a jump can be as short as any other.
      const hasJumped = isJumping;
      isJumping = moved > JUMP_HOURS;
      if (isJumping) return;

      if (before !== undefined && !hasJumped && Math.floor(hour) !== Math.floor(before)) {
        const strikes = Math.floor(hour);
        if (strikes >= BELL.from && strikes <= BELL.to) play("bell", bell.volume, bell.side);
      }
      for (const { sound, from, to, every } of SINGERS) {
        if (hour < from || hour >= to) continue;
        // By chance, so that it never sounds like a clock, and equally often at any frame rate.
        if (random() < 1 - Math.exp(-seconds / every)) {
          play(sound, 0.3 + 0.7 * random(), 1.6 * random() - 0.8);
        }
      }
    },
  };
}

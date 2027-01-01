import { createQualityChooser, type Quality } from "./quality";
import type { ShadowDetail } from "./shadows";

/** What each level changes. Everything else is the same, because hiding far things saves little. */
export const DETAILS: Readonly<Record<Quality, { pixelRatio: number; shadows: ShadowDetail; name: string }>> = {
  // Phones can report a ratio of 3 or more. Above 2 costs speed and is hard to see.
  high: { pixelRatio: 2, shadows: "full", name: "alto" },
  medium: { pixelRatio: 1.5, shadows: "simple", name: "médio" },
  low: { pixelRatio: 1, shadows: "off", name: "baixo" },
};

/** The first pictures are always slow: the device is still preparing the village. */
const WARM_UP_MS = 3000;
/** One slow day, such as with an empty battery, must not count forever. */
const DAYS_REMEMBERED = 7;
const MS_PER_DAY = 86_400_000;
const STORED = "alcanhoes-quality";

export interface Device {
  readonly hardwareConcurrency?: number;
  /** In GB, and only known in some browsers. */
  readonly deviceMemory?: number;
}

export function isQuality(value: unknown): value is Quality {
  return typeof value === "string" && Object.hasOwn(DETAILS, value);
}

/** The level of the last visit. Without one, only an old or very simple device starts on low. */
export function firstQuality(device: Device, stored: string | null, now: number): Quality {
  const [level, time] = (stored ?? "").split(" ");
  const age = now - Number(time);
  if (isQuality(level) && age >= 0 && age < DAYS_REMEMBERED * MS_PER_DAY) return level;
  const isWeak = (device.hardwareConcurrency ?? 8) < 4 || (device.deviceMemory ?? 8) <= 2;
  return isWeak ? "low" : "high";
}

export interface Detail {
  readonly quality: Quality;
  /** Call for every picture, with the time since the last one. */
  frame(durationMs: number): void;
}

/**
 * Calls `apply` at once, and again whenever the device turns out to be too slow or fast enough for
 * another level. `fixed` keeps one level, for a test.
 */
export function createDetail(
  apply: (quality: Quality) => void,
  fixed: unknown,
  device: Device = navigator,
  store: Pick<Storage, "getItem" | "setItem"> = localStorageOrNothing(),
): Detail {
  const isFixed = isQuality(fixed);
  let quality = isFixed ? fixed : firstQuality(device, store.getItem(STORED), Date.now());
  const chooser = createQualityChooser(quality);
  let warm = 0;
  apply(quality);

  return {
    get quality() {
      return quality;
    },
    frame(durationMs) {
      if (isFixed) return;
      if (warm < WARM_UP_MS) {
        warm += durationMs;
        return;
      }
      const next = chooser.frame(durationMs);
      if (next === quality) return;
      quality = next;
      store.setItem(STORED, `${quality} ${Date.now()}`);
      apply(quality);
    },
  };
}

/** Some browsers keep nothing, or not for everyone. Then each visit starts as the first one. */
function localStorageOrNothing(): Pick<Storage, "getItem" | "setItem"> {
  return {
    getItem(key) {
      try {
        return localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        localStorage.setItem(key, value);
      } catch {
        // Not important enough to tell the player.
      }
    },
  };
}

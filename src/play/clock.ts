/** One game hour takes one minute, so a day takes 24 minutes. */
const SECONDS_PER_HOUR = 60;
/** After a jump, the sun does not appear somewhere else: the time runs there quickly. */
const JUMP_SECONDS = 2;
/** A longer frame means a hidden tab. Time stands still there. */
const LONGEST_FRAME = 0.25;

/** The times to jump to, in hours on the clock of the village. */
export const TIMES = [
  { hour: 9, name: "Manhã" },
  { hour: 15.5, name: "Tarde" },
  { hour: 19, name: "Pôr do sol" },
  { hour: 22, name: "Noite" },
] as const;
export const START_HOUR = 15.5;

export interface Clock {
  /** From 0 up to 24. */
  readonly hour: number;
  /** Where `jump` goes. */
  readonly next: (typeof TIMES)[number];
  update(seconds: number): void;
  jump(): void;
}

export function createClock(start = START_HOUR): Clock {
  let hour = start;
  let jumping: { to: number; speed: number } | undefined;

  const next = (): (typeof TIMES)[number] => {
    const from = jumping ? jumping.to : hour;
    return TIMES.find((time) => time.hour > from + 0.01) ?? TIMES[0];
  };
  return {
    get hour() {
      return hour;
    },
    get next() {
      return next();
    },
    update(seconds) {
      const step = Math.min(Math.max(seconds, 0), LONGEST_FRAME);
      if (!jumping) {
        hour = (hour + step / SECONDS_PER_HOUR) % 24;
        return;
      }
      const left = (jumping.to - hour + 24) % 24;
      if (jumping.speed * step < left) hour = (hour + jumping.speed * step) % 24;
      else {
        hour = jumping.to;
        jumping = undefined;
      }
    },
    jump() {
      const to = next().hour;
      jumping = { to, speed: ((to - hour + 24) % 24) / JUMP_SECONDS };
    },
  };
}

/**
 * Every day in the game is 22 September: day and night are equally long, and the sun sets in the
 * west. Summer time in Portugal is one hour ahead of UTC.
 */
export function toDate(hour: number): Date {
  return new Date(Date.UTC(2027, 8, 22) + (hour - 1) * 3_600_000);
}

/** Such as 15:30. */
export function showHour(hour: number): string {
  const minutes = Math.floor(hour * 60 + 1e-6) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

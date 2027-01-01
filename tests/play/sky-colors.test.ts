import { expect, test } from "vitest";
import { skyColors } from "../../src/play/sky-colors";

const COLORS = ["top", "horizon", "sun"] as const;
const STRENGTHS = ["sunStrength", "skyStrength"] as const;

const at = (degrees: number) => skyColors((degrees * Math.PI) / 180);
const rgb = (color: number) => [(color >> 16) & 0xff, (color >> 8) & 0xff, color & 0xff] as const;
const brightness = (color: number) => rgb(color).reduce((sum, part) => sum + part, 0) / 3;

// From -90 to 90 degrees in steps of 0.1.
const ALL = Array.from({ length: 1801 }, (_, i) => ({ degrees: (i - 900) / 10, sky: at((i - 900) / 10) }));

test("by day the sky is blue, and the light is strong and almost white", () => {
  for (const degrees of [30, 50, 74, 90]) {
    const sky = at(degrees);
    const [red, green, blue] = rgb(sky.top);
    expect(blue).toBeGreaterThan(green);
    expect(green).toBeGreaterThan(red);
    expect(Math.min(...rgb(sky.sun))).toBeGreaterThan(220);
    expect(sky.sunStrength).toBeGreaterThan(0.9);
    expect(sky.skyStrength).toBeGreaterThan(0.9);
  }
});

test("near sunrise and sunset the horizon and the light are warm", () => {
  for (const degrees of [0, 2, 5]) {
    const sky = at(degrees);
    for (const color of [sky.horizon, sky.sun]) {
      const [red, green, blue] = rgb(color);
      expect(red).toBeGreaterThan(green);
      expect(green).toBeGreaterThan(blue);
    }
  }
  expect(at(2).sunStrength).toBeGreaterThan(0);
  expect(at(2).sunStrength).toBeLessThan(0.3);
});

test("dusk is between sunset and night", () => {
  for (const color of ["top", "horizon"] as const) {
    expect(brightness(at(-6)[color])).toBeLessThan(brightness(at(0)[color]));
    expect(brightness(at(-6)[color])).toBeGreaterThan(brightness(at(-18)[color]));
  }
});

test("the night is dark blue, with a little soft light", () => {
  for (const degrees of [-18, -40, -90]) {
    const sky = at(degrees);
    for (const color of [sky.top, sky.horizon]) {
      const [red, green, blue] = rgb(color);
      expect(blue).toBeGreaterThan(green);
      expect(blue).toBeGreaterThan(red);
      expect(brightness(color)).toBeLessThan(60);
    }
    expect(sky.skyStrength).toBeGreaterThan(0.1);
    expect(sky.skyStrength).toBeLessThan(0.3);
  }
});

test("there is no sunlight when the sun is below the horizon, and some as soon as it is above", () => {
  for (const { degrees, sky } of ALL) {
    if (degrees <= 0) expect(sky.sunStrength, `at ${degrees}`).toBe(0);
    else expect(sky.sunStrength, `at ${degrees}`).toBeGreaterThan(0);
  }
});

test("no colour or strength jumps, and the strengths never fall as the sun rises", () => {
  for (const [i, { degrees, sky }] of ALL.entries()) {
    const before = ALL[i - 1]?.sky;
    if (!before) continue;
    for (const name of COLORS) {
      const old = rgb(before[name]);
      const change = Math.max(...rgb(sky[name]).map((part, c) => Math.abs(part - old[c]!)));
      // Out of 255. Rounding alone can give 1.
      expect(change, `${name} at ${degrees}`).toBeLessThanOrEqual(3);
    }
    for (const name of STRENGTHS) {
      const change = sky[name] - before[name];
      expect(change, `${name} at ${degrees}`).toBeGreaterThanOrEqual(0);
      expect(change, `${name} at ${degrees}`).toBeLessThan(0.01);
    }
  }
});

test("values always stay within the limits, also for impossible heights", () => {
  for (const sky of [...ALL.map((entry) => entry.sky), at(-500), at(500)]) {
    for (const name of COLORS) {
      expect(Number.isInteger(sky[name])).toBe(true);
      expect(sky[name]).toBeGreaterThanOrEqual(0);
      expect(sky[name]).toBeLessThanOrEqual(0xffffff);
    }
    for (const name of STRENGTHS) {
      expect(sky[name]).toBeGreaterThanOrEqual(0);
      expect(sky[name]).toBeLessThanOrEqual(1);
    }
    expect(sky.skyStrength).toBeGreaterThan(0);
  }
});

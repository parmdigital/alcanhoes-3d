import { expect, test } from "vitest";
import { sunPosition } from "../../src/play/sun";

const toDegrees = (radians: number) => (radians * 180) / Math.PI;

/** Smallest angle between two headings, so that 359 and 1 are 2 degrees apart. */
const between = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

// Reference: NASA JPL Horizons, https://ssd.jpl.nasa.gov/horizons/, read on 2027-01-01.
// Target 10 (Sun), observer at 39.2958 N, 8.6583 W, altitude 0, quantity 4 (apparent azimuth
// clockwise from north, and elevation), without refraction (AIRLESS). Times in UTC.
test.each([
  ["spring equinox, morning", "2027-03-20T09:00:00Z", 113.631, 25.827],
  ["spring equinox, midday", "2027-03-20T13:00:00Z", 187.006, 50.369],
  ["spring equinox, afternoon", "2027-03-20T17:00:00Z", 253.129, 19.44],
  ["summer solstice, morning", "2027-06-21T09:00:00Z", 92.54, 41.935],
  ["summer solstice, midday", "2027-06-21T13:00:00Z", 199.232, 73.371],
  ["summer solstice, afternoon", "2027-06-21T17:00:00Z", 274.807, 32.816],
  ["winter solstice, morning", "2027-12-22T09:00:00Z", 131.721, 9.956],
  ["winter solstice, midday", "2027-12-22T13:00:00Z", 186.927, 26.951],
  ["winter solstice, afternoon", "2027-12-22T17:00:00Z", 237.467, 1.652],
])("%s matches the reference within 1 degree", (_name, time, heading, height) => {
  const sun = sunPosition(new Date(time));
  expect(between(toDegrees(sun.heading), heading)).toBeLessThan(1);
  expect(Math.abs(toDegrees(sun.height) - height)).toBeLessThan(1);
});

test("the sun is below the horizon at midnight", () => {
  expect(sunPosition(new Date("2027-06-21T00:30:00Z")).height).toBeLessThan(0);
  expect(sunPosition(new Date("2027-12-22T00:30:00Z")).height).toBeLessThan(0);
});

test("the same moment written in another time zone gives the same sun", () => {
  expect(sunPosition(new Date("2027-06-21T14:00:00+01:00"))).toEqual(
    sunPosition(new Date("2027-06-21T13:00:00Z")),
  );
});

test("the heading stays between 0 and a full turn, also before the year 2000", () => {
  for (const start of ["1974-04-25T00:00:00Z", "2027-06-21T00:00:00Z"]) {
    for (let hour = 0; hour < 24; hour++) {
      const { heading } = sunPosition(new Date(Date.parse(start) + hour * 3_600_000));
      expect(heading).toBeGreaterThanOrEqual(0);
      expect(heading).toBeLessThan(2 * Math.PI);
    }
  }
});

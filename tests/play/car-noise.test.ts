import { expect, test } from "vitest";
import { carNoises, type CarNoise, type Ears, type NoisyCar } from "../../src/play/car-noise";

const NORTH: Ears = { x: 100, z: -50, heading: 0 };
/** A car that is this far to the east and to the south of the ears. */
const at = (east: number, south: number, speed = 8): NoisyCar => ({ x: 100 + east, z: -50 + south, speed });
const hear = (car: NoisyCar, ears = NORTH): CarNoise => carNoises(ears, [car])[0]!;

test("near is louder, and further than 60 m is exactly 0", () => {
  const volumes = Array.from({ length: 61 }, (_, metres) => hear(at(0, -metres)).volume);
  for (const [i, volume] of volumes.entries()) if (i > 0) expect(volume).toBeLessThan(volumes[i - 1]!);
  expect(volumes[0]).toBeGreaterThan(0.5);
  expect(volumes[59]).toBeGreaterThan(0);
  for (const metres of [60, 60.1, 500, 1e9]) expect(hear(at(metres, 0)).volume).toBe(0);
});

test("there is no step on the way to silence", () => {
  const step = 0.1;
  let before = hear(at(0, 0, 14)).volume;
  for (let metres = step; metres < 70; metres += step) {
    const { volume } = hear(at(metres, 0, 14));
    expect(Math.abs(volume - before)).toBeLessThan(0.01);
    if (metres > 55) expect(Math.abs(volume - before)).toBeLessThan(0.0005);
    before = volume;
  }
});

test("a faster car is louder and higher, up to a limit, also backwards", () => {
  const [standing, slow, fast] = [0, 4, 14].map((speed) => hear(at(0, -10, speed))) as [CarNoise, CarNoise, CarNoise];
  expect(standing.volume).toBeGreaterThan(0);
  expect(slow.volume).toBeGreaterThan(standing.volume);
  expect(fast.volume).toBeGreaterThan(slow.volume);
  expect(standing.pitch).toBe(1);
  expect(slow.pitch).toBeGreaterThan(1);
  expect(fast.pitch).toBeGreaterThan(slow.pitch);
  expect(hear(at(0, -10, 100))).toEqual(fast);
  expect(hear(at(0, -10, -4))).toEqual(slow);
});

test.each([
  ["north", 0, [20, 0]],
  ["east", Math.PI / 2, [0, 20]],
  ["south", Math.PI, [-20, 0]],
  ["west", -Math.PI / 2, [0, -20]],
] as const)("looking %s, right is right and left is left", (_, heading, [east, south]) => {
  const ears = { ...NORTH, heading };
  expect(hear(at(east, south), ears).side).toBeGreaterThan(0.9);
  expect(hear(at(-east, -south), ears).side).toBeLessThan(-0.9);
  // Straight ahead and behind: a quarter turn from the right.
  expect(hear(at(south, -east), ears).side).toBeCloseTo(0, 9);
  expect(hear(at(-south, east), ears).side).toBeCloseTo(0, 9);
});

test.each([0, 0.3, 2])("a car that passes %d m in front moves smoothly from left to right", (ahead) => {
  let before = hear(at(-70, -ahead)).side;
  expect(before).toBeLessThan(-0.9);
  for (let east = -70; east <= 70; east += 0.1) {
    const { side } = hear(at(east, -ahead));
    expect(side).toBeGreaterThanOrEqual(before - 0.001);
    expect(side - before).toBeLessThan(0.05);
    before = side;
  }
  expect(before).toBeGreaterThan(0.9);
});

test("a car exactly where the ears are is in the middle", () => {
  const { volume, side } = hear(at(0, 0));
  expect(side).toBeCloseTo(0, 9);
  expect(volume).toBeGreaterThan(0.5);
  expect(volume).toBeLessThanOrEqual(1);
});

test("together the cars are never louder than 1, and the nearest stays the loudest", () => {
  const noises = carNoises(NORTH, [at(1, 0, 14), at(0, 2, 14), at(-3, 0, 14), at(0, -20, 14)]);
  expect(noises.reduce((sum, { volume }) => sum + volume, 0)).toBeCloseTo(1, 9);
  const volumes = noises.map(({ volume }) => volume);
  expect(volumes).toEqual([...volumes].sort((a, b) => b - a));
});

test("a far car does not change how loud a near one is, and the order stays", () => {
  const near = at(5, 0);
  expect(carNoises(NORTH, [at(300, 0), near])[1]).toEqual(hear(near));
  expect(carNoises(NORTH, [])).toEqual([]);
});

test("no result is ever NaN or outside its limits", () => {
  const places = [0, -0, 1e-12, 3, -59.999, 60, 1e9];
  for (const heading of [0, -7, Math.PI, 1e6]) {
    for (const east of places) {
      for (const south of places) {
        for (const speed of [0, -0, 8, -3, 1e9]) {
          for (const { volume, side, pitch } of carNoises({ ...NORTH, heading }, Array<NoisyCar>(4).fill(at(east, south, speed)))) {
            expect(volume >= 0 && volume <= 1).toBe(true);
            expect(side >= -1 && side <= 1).toBe(true);
            expect(pitch >= 1 && pitch <= 2.8).toBe(true);
          }
        }
      }
    }
  }
});

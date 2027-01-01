import { expect, test } from "vitest";
import type { Point } from "../../src/contracts/world";
import { createPeople } from "../../src/play/people";
import type { WalkState } from "../../src/play/walk";

const AWAY = { x: 5000, z: 5000, heading: 0 };
const LINE: Point[] = [{ x: 0, z: 0 }, { x: 20, z: 0 }];
const NORTH = 0;

function create(line = LINE, height = (x: number) => 10 + 0 * x, fps = 60) {
  const people = createPeople({ heightAt: height }, [line]);
  const run = (
    seconds: number,
    others: { person?: Point; car?: typeof AWAY } = {},
    check: (state: WalkState) => void = () => {},
  ): WalkState => {
    let state = people.places[0]!;
    for (let i = 0; i < Math.round(seconds * fps); i++) {
      state = people.update({ seconds: 1 / fps, car: AWAY, ...others })[0]!;
      check(state);
    }
    return state;
  };
  return { people, run };
}

test.each([20, 60])("a person walks to both ends of the line and back, and never leaves it (%d fps)", (fps) => {
  const { run } = create(LINE, undefined, fps);
  const xs: number[] = [];
  const end = run(120, {}, ({ x, z }) => {
    xs.push(x);
    expect(z).toBeCloseTo(0, 9);
  });
  expect(Math.min(...xs)).toBeCloseTo(0, 6);
  expect(Math.max(...xs)).toBeCloseTo(20, 6);
  expect(end.walked).toBeGreaterThan(60);
});

test("at an end, a person waits, turns round on the spot and looks where the way goes", () => {
  const { run } = create();
  let still = 0;
  let longest = 0;
  let last: WalkState | undefined;
  run(60, {}, (state) => {
    if (last && state.walked === last.walked) still += 1 / 60;
    else {
      if (last && state.x !== last.x) {
        const way = state.x > last.x ? Math.PI / 2 : -Math.PI / 2;
        expect(Math.cos(state.heading - way)).toBeGreaterThan(0.9);
      }
      still = 0;
    }
    if (last) expect(Math.abs(state.heading - last.heading)).toBeLessThan(0.06); // no jump
    longest = Math.max(longest, still);
    last = state;
  });
  expect(longest).toBeGreaterThan(3);
  expect(longest).toBeLessThan(5);
});

test("with the player in the way, a person stops before touching, and then turns back", () => {
  const { run } = create();
  const player = { x: 12, z: 0 };
  let furthest = 0;
  const end = run(60, { person: player }, ({ x }) => {
    furthest = Math.max(furthest, x);
    expect(Math.hypot(x - player.x)).toBeGreaterThan(0.75);
  });
  expect(furthest).toBeGreaterThan(10); // comes near
  expect(end.walked).toBeGreaterThan(25); // and does not stay there
});

test("a player who stands beside the line does not stop anybody", () => {
  const xs: number[] = [];
  create().run(60, { person: { x: 12, z: 0.95 } }, ({ x }) => xs.push(x));
  expect(Math.max(...xs)).toBeCloseTo(20, 6);
});

test("somebody who stands too close can still walk away", () => {
  const { people, run } = create();
  const { x } = people.places[0]!;
  const end = run(20, { person: { x: x - 0.5, z: 0 } });
  expect(end.walked).toBeGreaterThan(10);
});

test("a person also stops for the car of the player", () => {
  const car = { x: 12, z: 0, heading: NORTH }; // 1.6 m wide, across the line
  const { run } = create();
  const end = run(60, { car }, ({ x }) => expect(Math.abs(x - 12)).toBeGreaterThan(0.8 + 0.35));
  expect(end.walked).toBeGreaterThan(20);
});

test("between two things, a person waits, and goes on when one leaves", () => {
  const { people, run } = create();
  const { x, walked } = run(8);
  const closed = { person: { x: x + 1, z: 0 }, car: { x: x - 1.6, z: 0, heading: NORTH } };
  const { heading } = people.places[0]!;
  // Without turning round and round.
  const before = run(20, closed, (state) => expect(state.heading).toBeCloseTo(heading, 1)).walked;
  expect(before).toBeLessThan(walked + 1);
  expect(run(20, { car: closed.car }).walked).toBeGreaterThan(before + 5);
});

test("people stand on the ground, and are solid where they are drawn", () => {
  const { people, run } = create(LINE, (x) => 50 + x / 10);
  const { x, y, z } = run(5);
  expect(y).toBeCloseTo(50 + x / 10, 9);
  const { footprint, bottom, top } = people.colliders[0]!;
  for (const p of footprint) expect(Math.hypot(p.x - x, p.z - z)).toBeCloseTo(0.35, 9);
  expect(bottom).toBeLessThan(y);
  expect(top).toBeCloseTo(y + 1.8, 9);
});

test("each has their own pace, and a hidden tab does not make them jump", () => {
  const people = createPeople({ heightAt: () => 0 }, [LINE, LINE, LINE]);
  const before = people.places;
  const after = people.update({ seconds: 600, car: AWAY });
  const walked = after.map((state) => state.walked);
  expect(new Set(walked).size).toBe(3);
  for (const [i, state] of after.entries()) {
    expect(Math.hypot(state.x - before[i]!.x)).toBeLessThan(0.4);
  }
  expect(createPeople({ heightAt: () => 0 }, []).update({ seconds: 1, car: AWAY })).toEqual([]);
});

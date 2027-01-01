# Tasks for Servente (Account B, helper)

Account A writes the tasks here. Account B changes only the status and the handoff.
Status: `todo`, `doing`, `done`, `blocked`. Set `done` inside the pull request: merged means done.
Nothing in `tasks/A.md` may wait for a helper task.

| ID | Task | Files it may edit | Check that proves it | Model | Status |
|---|---|---|---|---|---|
| S1 | Sun position over the village | `src/play/sun.ts`, `tests/play/sun.test.ts` | `npx vitest run tests/play/sun.test.ts` | Sonnet | done |
| S2 | Performance meter text | `src/ui/perf.ts`, `tests/play/perf.test.ts` | `npx vitest run tests/play/perf.test.ts` | Sonnet | done |
| S3 | Clean building outlines | `tools/outline.ts`, `tests/world/outline.test.ts` | `npx vitest run tests/world/outline.test.ts` | Sonnet | done |
| S4 | Minimap positions | `src/ui/minimap-view.ts`, `tests/play/minimap-view.test.ts` | `npx vitest run tests/play/minimap-view.test.ts` | Sonnet | done |
| S5 | When a footstep sounds | `src/play/steps.ts`, `tests/play/steps.test.ts` | `npx vitest run tests/play/steps.test.ts` | Sonnet | done |
| S6 | Ground height from a grid | `src/world/height-grid.ts`, `tests/world/height-grid.test.ts` | `npx vitest run tests/world/height-grid.test.ts` | Sonnet | done |
| S7 | Choose the drawing quality | `src/play/quality.ts`, `tests/play/quality.test.ts` | `npx vitest run tests/play/quality.test.ts` | Sonnet | done |
| S8 | Footstep sounds without recordings | `src/play/step-sound.ts`, `tests/play/step-sound.test.ts` | `npx vitest run tests/play/step-sound.test.ts` | Sonnet | done |
| S9 | Routes along the streets | `src/play/routes.ts`, `tests/play/routes.test.ts` | `npx vitest run tests/play/routes.test.ts` | Sonnet | todo |
| S10 | Name of the street | `src/play/street-name.ts`, `tests/play/street-name.test.ts` | `npx vitest run tests/play/street-name.test.ts` | Sonnet | todo |
| S11 | Colours of the sky | `src/play/sky-colors.ts`, `tests/play/sky-colors.test.ts` | `npx vitest run tests/play/sky-colors.test.ts` | Sonnet | todo |

One task at a time, in this order. New files only, no new library, no change to `src/main.ts` or `src/contracts/`. Account A connects them later.

### S9: routes along the streets
- Goal: a small object made once from `world.roads`. It receives two places and returns the shortest route along the roads as a list of `Point`, or `undefined` if the roads do not connect them.
- Roads join only where they share exactly the same point, as the contract says. Two roads that cross without a shared point do not join.
- The route starts and ends at the road points nearest to the two places. Every road can be used in both directions: one-way streets are not in the contract yet.
- Do not change the input. The same question always gives the same answer.
- Done when: tests cover one road, a junction in the middle of a road, a shorter and a longer way round, a loop, a crossing without a shared point, two separate groups of roads, the same start and end, and no roads at all. One test uses the real `public/data/roads.json` and checks that each step of a route follows a piece of a road. Say in the handoff how many separate groups the real roads have.
- Used by B4.3.

### S10: name of the street
- Goal: a small object made once from `world.roads`. It receives the place of the player and returns the `name` of the street they are in, or `undefined`.
- In a street means: at most 3 m outside the edge of the road, measured from its centre line and its `width`. The nearest edge wins. Roads without a name are ignored.
- The name must not flicker at a junction: keep the current street until another one is at least 1 m nearer, or until the player has left it.
- Never invent or correct a name. Return it exactly as it is in the data.
- Done when: tests cover the middle and the edge of a street, just inside and just outside the 3 m, a bend, a road without a name, no roads, and a walk through a junction where the name changes only once.
- Used by B2.2.

### S11: colours of the sky
- Goal: a pure function that takes the height of the sun in radians, as `sunPosition` in `src/play/sun.ts` returns it, and gives the colour of the sky at the top, the colour at the horizon, the colour of the sunlight, and the strength of the sunlight and of the soft light from the sky.
- Colours are numbers such as `0x87b5d9`, as three.js accepts them. Strengths go from 0 to 1.
- Day, warm light near sunrise and sunset, dusk, and night. Sunlight is zero when the sun is below the horizon. Night is dark blue and the soft light never reaches zero, so that the player can still see the way.
- Changes are gradual: no jump in colour or strength at any height.
- It does not use three.js or touch the page.
- Done when: tests cover day, sunset and night, heights from -90 to 90 degrees in steps of 0.1 without a jump, strengths that never fall as the sun rises, and values that always stay within the limits.
- Say in the handoff that nobody has looked at the colours yet. Account A and the human judge them in B3.1.
- Used by B3.1.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S8
- Done: `footstepSound(surface, sampleRate, seed)` in `src/play/step-sound.ts` returns the samples of one footstep.
- Not done: **nobody has listened to it yet.** Account A and the human judge the sound in B3.2. The numbers in `RECIPES` are first guesses.
- Account A needs to know: make a few sounds per surface once, with seeds 0, 1, 2..., and reuse them instead of making one per step. The seed must be a whole number.

### 2027-01-01, S7
- Done: `createQualityChooser(start)` in `src/play/quality.ts`. Call `frame(durationMs)` once per frame; it returns `low`, `medium` or `high`. It uses the average of the last 3 and the last 10 seconds.
- Not done: nothing changes in the drawing; that is B3.3.
- Account A needs to know: three effects of the rules. A device where every frame takes more than 250 ms (under 4 per second) never goes down, because those frames are ignored. A screen limited to 50 or 30 frames per second never goes up. A level ruled out by a slow start, such as while the village loads, stays ruled out, so start measuring after loading.

### 2027-01-01, S6
- Done: `createHeightAt(grid)` in `src/world/height-grid.ts` checks the grid once and returns `heightAt(x, z)`. It matches a `PlaneGeometry` by ray casting within 1 mm.
- Not done: nothing reads the LiDAR data; that is A2.1.
- Account A needs to know: heights are not copied, so do not change them afterwards. Holes in the LiDAR data must be filled first, because a height that is not finite throws an error; a "no data" number such as -9999 is not detected. The ground must be drawn with the same spacing as the grid, or the two will not match.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

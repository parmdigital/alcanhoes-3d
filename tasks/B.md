# Tasks for Servente (Account B, helper)

Account A writes the tasks here. Account B changes only the status and the handoff.
Status: `todo`, `doing`, `done`, `blocked`. Set `done` inside the pull request: merged means done.
Nothing in `tasks/A.md` may wait for a helper task.

| ID | Task | Files it may edit | Check that proves it | Model | Status |
|---|---|---|---|---|---|
| S1 | Sun position over the village | `src/play/sun.ts`, `tests/play/sun.test.ts` | `npx vitest run tests/play/sun.test.ts` | Sonnet | done |
| S2 | Performance meter text | `src/ui/perf.ts`, `tests/play/perf.test.ts` | `npx vitest run tests/play/perf.test.ts` | Sonnet | done |

Both tasks: new files only, no new library, no change to `src/main.ts`. Account A connects them to the game later.

### S1: sun position
- Goal: a pure function that takes a `Date` and returns the height of the sun above the horizon and its heading, both in radians. Heading is clockwise from north, as in `src/contracts/world.ts`. The place is 39.2958 N, 8.6583 W.
- Work in UTC, so that the result does not depend on the time zone of the device.
- Done when: tests compare both solstices and one equinox, in the morning, at midday and in the afternoon, with reference values, within 1 degree. Cite the source of the values in the test. Do not take them from your own function.
- Used by B3.1.

### S2: performance meter
- Goal: a small object that receives the duration of each frame, the draw calls and the triangles, and returns one line of text with frames per second (average of the last second), draw calls and triangles.
- It does not touch the page or three.js: it only receives numbers and returns text.
- Done when: tests cover a steady 60 and 30 frames per second, one long pause, and the start with no data yet. The text never shows `NaN` or `Infinity`.
- Used by B2.3.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S1
- Done: `sunPosition(date)` in `src/play/sun.ts` returns `{ height, heading }` in radians. Checked against NASA JPL Horizons.
- Not done: no light or sky; that is B3.1. The bending of light by the air is ignored (about half a degree at sunset).
- Account A needs to know: height is negative at night. In game axes, the direction towards the sun is x = cos(height) * sin(heading), y = sin(height), z = -cos(height) * cos(heading).

### 2027-01-01, S2
- Done: `createPerfMeter()` in `src/ui/perf.ts`. Call `frame(durationMs, drawCalls, triangles)` once per frame and `text()` when the line on screen is refreshed.
- Not done: nothing is connected to the page; that is B2.3.
- Account A needs to know: durations are in milliseconds. Pass the real time between frames, not a value already capped for the movement, or pauses will not show. Missing data shows as `--`.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

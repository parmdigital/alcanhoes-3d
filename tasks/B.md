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
| S8 | Footstep sounds without recordings | `src/play/step-sound.ts`, `tests/play/step-sound.test.ts` | `npx vitest run tests/play/step-sound.test.ts` | Sonnet | todo |

One task at a time, in this order. New files only, no new library, no change to `src/main.ts` or `src/contracts/`. Account A connects them later.

### S6: ground height from a grid
- Goal: a pure function that takes a regular grid of heights and returns `heightAt(x, z)`. The grid has the `x` and `z` of its north-west corner, the spacing in metres, the number of columns and rows, and the heights row by row: west to east, then north to south.
- It must match the ground as three.js draws it. `PlaneGeometry`, laid flat as in `src/world/mock.ts`, cuts each square into two flat triangles along the line from its south-west to its north-east corner. Use the triangle the place is in, not a smooth blend of the four corners.
- Outside the grid, return the height at the nearest edge, as the contract says.
- Throw a clear error if the number of heights is not columns times rows, if there are fewer than 2 columns or rows, or if a height is not a finite number.
- Done when: tests cover the grid points, both triangles of one square, all four sides and a corner outside the grid, each error, and a bumpy grid compared with a real `PlaneGeometry` by ray casting, within 1 mm.
- Used by A2.1.

### S7: choose the drawing quality
- Goal: a small object that starts at `low`, `medium` or `high`, receives the duration of each frame in milliseconds and returns the level to use.
- Go down one level after 3 seconds in a row with an average under 27 frames per second. Go up one level after 10 seconds in a row with an average above 55.
- After each change, start measuring again from zero. Never go back up to a level that was already too slow, so that it does not jump back and forth.
- Ignore frames longer than 250 ms and invalid durations: a hidden tab is not a slow device.
- It changes nothing in the drawing. It only returns the level.
- Done when: tests cover a steady 60, 40 and 20 frames per second from each starting level, one long pause, a slow moment that is too short to count, and a device that is fast on medium but slow on high.
- Used by B3.3.

### S8: footstep sounds without recordings
- Goal: a pure function that takes a `Surface`, a sample rate and a seed, and returns the samples of one short footstep as a `Float32Array`. It is made from filtered noise, so there is no recording and no licence to check.
- At most 0.25 s long. Every sample is between -1 and 1. It starts and ends at silence, without a click.
- `road` and `calcada` are short and hard, `grass` and `dirt` are softer and duller. The same seed gives the same sound, and another seed a slightly different one. Do not use `Math.random`.
- It does not play anything and does not use the Web Audio API.
- Done when: tests cover the length at 44100 and 48000 samples per second, the limits, the silent start and end, the same and a different seed, and that `grass` has less high sound than `road`.
- Say in the handoff that nobody has listened to it yet. Account A and the human judge the sound in B3.2.
- Used by B3.2.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S7
- Done: `createQualityChooser(start)` in `src/play/quality.ts`. Call `frame(durationMs)` once per frame; it returns `low`, `medium` or `high`. It uses the average of the last 3 and the last 10 seconds.
- Not done: nothing changes in the drawing; that is B3.3.
- Account A needs to know: three effects of the rules. A device where every frame takes more than 250 ms (under 4 per second) never goes down, because those frames are ignored. A screen limited to 50 or 30 frames per second never goes up. A level ruled out by a slow start, such as while the village loads, stays ruled out, so start measuring after loading.

### 2027-01-01, S6
- Done: `createHeightAt(grid)` in `src/world/height-grid.ts` checks the grid once and returns `heightAt(x, z)`. It matches a `PlaneGeometry` by ray casting within 1 mm.
- Not done: nothing reads the LiDAR data; that is A2.1.
- Account A needs to know: heights are not copied, so do not change them afterwards. Holes in the LiDAR data must be filled first, because a height that is not finite throws an error; a "no data" number such as -9999 is not detected. The ground must be drawn with the same spacing as the grid, or the two will not match.

### 2027-01-01, S5
- Done: `createFootsteps()` in `src/play/steps.ts`. Call `frame(walked, surface)` once per frame; it returns the surface when a foot lands, otherwise `undefined`.
- Not done: no sound is played; that is B3.2.
- Account A needs to know: the first step is at 0.375 m and then every 0.75 m, because that is when the legs in `character.ts` are furthest apart. If `METRES_PER_CYCLE` changes there, change `METRES_PER_STEP` here.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

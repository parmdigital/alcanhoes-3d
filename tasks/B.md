# Tasks for Servente (Account B, helper)

Account A writes the tasks here. Account B changes only the status and the handoff.
Status: `todo`, `doing`, `done`, `blocked`. Set `done` inside the pull request: merged means done.
Nothing in `tasks/A.md` may wait for a helper task.

| ID | Task | Files it may edit | Check that proves it | Model | Status |
|---|---|---|---|---|---|
| S1 | Sun position over the village | `src/play/sun.ts`, `tests/play/sun.test.ts` | `npx vitest run tests/play/sun.test.ts` | Sonnet | done |
| S2 | Performance meter text | `src/ui/perf.ts`, `tests/play/perf.test.ts` | `npx vitest run tests/play/perf.test.ts` | Sonnet | done |
| S3 | Clean building outlines | `tools/outline.ts`, `tests/world/outline.test.ts` | `npx vitest run tests/world/outline.test.ts` | Sonnet | done |
| S4 | Minimap positions | `src/ui/minimap-view.ts`, `tests/play/minimap-view.test.ts` | `npx vitest run tests/play/minimap-view.test.ts` | Sonnet | todo |
| S5 | When a footstep sounds | `src/play/steps.ts`, `tests/play/steps.test.ts` | `npx vitest run tests/play/steps.test.ts` | Sonnet | todo |

One task at a time, in this order. New files only, no new library, no change to `src/main.ts` or `src/contracts/`. Account A connects them later.

### S3: clean building outlines
- Goal: a pure function that takes the corners of one outline (`readonly Point[]` from `src/contracts/world.ts`, in metres) and returns a clean outline, or `undefined` if it is not usable.
- Clean means: no repeated corners, the first corner not repeated at the end, and no corner that lies less than 5 cm from the straight line between its neighbours.
- Not usable means: fewer than 3 corners left, an area under 4 square metres, or a coordinate that is not a finite number.
- Keep the order and direction of the corners. Do not change the input. Do not read files: that is A1.1.
- Done when: tests cover a closed rectangle, repeated corners, extra corners along a straight wall (also where the list starts), an L-shape that must keep its 6 corners, and each unusable case.
- Used by A1.1.

### S4: minimap positions
- Goal: a pure function that takes a place in the world, the player's place, the width of the square map in pixels and how many metres it shows from side to side. It returns `x` and `y` in pixels from the top left corner, and whether the place is on the map.
- The player is always in the middle. North (-z) is up and east (+x) is right, whichever way the player faces.
- A place outside the map goes to the edge, on the straight line from the middle towards it, so that a far landmark still shows its direction.
- It does not draw anything.
- Done when: tests cover the player's own place, all four directions, a place exactly on the edge, and far places straight and diagonal.
- Used by B2.2.

### S5: when a footstep sounds
- Goal: a small object that receives the metres walked so far (`walked` in `WalkState`, `src/play/walk.ts`) and the `Surface` under the feet. It returns the surface if a foot touches the ground in this frame, otherwise `undefined`.
- One step every 0.75 m, which is half of `METRES_PER_CYCLE` in `src/play/character.ts`. Write the number with a comment that says so. Do not edit that file.
- A long frame that covers several steps gives one sound, not several. Standing still gives none.
- It plays no sound.
- Done when: tests cover 10 m walked at 30 and at 144 frames per second with the same number of steps, standing still, one long frame, and a change of surface.
- Used by B3.2.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S3
- Done: `cleanOutline(corners)` in `tools/outline.ts` returns the clean outline or `undefined`.
- Not done: outlines that cross themselves are not detected.
- Account A needs to know: convert to game metres first. If the first corner is removed because it lies on a straight wall, the outline starts at the next one.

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

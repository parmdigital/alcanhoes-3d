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
| S9 | Routes along the streets | `src/play/routes.ts`, `tests/play/routes.test.ts` | `npx vitest run tests/play/routes.test.ts` | Sonnet | done |
| S10 | Name of the street | `src/play/street-name.ts`, `tests/play/street-name.test.ts` | `npx vitest run tests/play/street-name.test.ts` | Sonnet | done |
| S11 | Colours of the sky | `src/play/sky-colors.ts`, `tests/play/sky-colors.test.ts` | `npx vitest run tests/play/sky-colors.test.ts` | Sonnet | done |
| S12 | Draw the minimap | `src/ui/minimap-draw.ts`, `tests/play/minimap-draw.test.ts` | `npx vitest run tests/play/minimap-draw.test.ts` | Sonnet | done |
| S13 | Routes from anywhere on a road | `src/play/routes.ts`, `tests/play/routes.test.ts` | `npx vitest run tests/play/routes.test.ts` | Sonnet | todo |
| S14 | Moving along a route | `src/play/follow.ts`, `tests/play/follow.test.ts` | `npx vitest run tests/play/follow.test.ts` | Sonnet | todo |

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts` or `src/contracts/`. Account A connects them later.

### S12: draw the minimap
- Goal: a function that draws the map on a 2D canvas context it receives. It also receives the width of the square map in pixels, how many metres it shows, the roads and landmarks of the `World`, and the place and heading of the player.
- Clear the map, then draw the background, the roads, the landmarks and the player, in this order. North is always up. The player is an arrow in the middle that turns with `heading`.
- Roads have their real width, but at least 1 pixel. Leave out roads that are fully outside the map. Do not use `minimapPosition` for road points: it moves far points to the edge, which would bend the roads.
- Use `minimapPosition` for landmarks. Keep the whole icon inside the map, also at the edge.
- It does not create the canvas, touch the page or read the size of the screen.
- Done when: tests with a small stand-in for the context cover the order, a road that crosses the map with both ends outside, a road left out, the arrow facing north and east, a landmark near and one far away, and no roads or landmarks. Leave the context settings as they were.
- Say in the handoff that nobody has looked at it yet.
- Used by B2.2.

### S13: routes from anywhere on a road
- Goal: change `between` of `createRoutes` so that a route starts and ends at the nearest place along a road, not only at a point of the road data. This is the limit you described in the handoff of S9.
- Two places on the same piece of road give a direct route, without going to a junction and back. The points in between stay exactly as in the data.
- Everything else stays the same: the names, the types, `undefined` when there is no connection, and the same answer to the same question.
- Done when: tests cover the middle of a long straight road, two places on the same piece in both directions, a place nearest to an end, a start in the middle where the shorter way goes back first, and a loop. Change an old test only if it describes the old start and end, and say which ones in the pull request.
- Used by B4.3.

### S14: moving along a route
- Goal: a pure function or small object that takes a route (`readonly Point[]`) and the metres travelled, and returns the place and the heading there. It also gives the total length of the route.
- Heading is in radians clockwise from north, as in the contract. It turns gradually near a corner, over at most 1 m before and 1 m after it, and always the short way round. The place stays on the line.
- Before the start it gives the start, and after the end the end. Repeated points, a route with one point and very short pieces never give `NaN`. An empty route throws a clear error.
- Done when: tests cover the four directions, the middle of a piece, a corner, a turn across north, both ends, a one-point route, repeated points, and a long route in steps of 1 cm without a jump in place or heading.
- Used by B4.3.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S12
- Done: `drawMinimap(context, { widthPixels, widthMetres, roads, landmarks, player })` in `src/ui/minimap-draw.ts` draws the whole map again on each call.
- Not done: **nobody has looked at it in the game yet.** The colours and sizes at the top of the file are first guesses.
- Account A needs to know: icons and lines grow with `widthPixels`, so on a sharp screen give the canvas its real pixels (CSS size times the pixel ratio) and pass that width. Roads are cut off at the edge of the map, but it stays square: round corners are for the CSS.

### 2027-01-01, S11
- Done: `skyColors(sunHeight)` in `src/play/sky-colors.ts` returns `{ top, horizon, sun, sunStrength, skyStrength }`.
- Not done: **nobody has looked at the colours in the game yet.** Account A and the human judge them in B3.1. The numbers in `STOPS` are first guesses.
- Account A needs to know: strengths go from 0 to 1, so multiply them by the strength of each lamp in the scene. By day, the horizon has the same colour as the background in `src/main.ts` now.

### 2027-01-01, S10
- Done: `createStreetNames(roads)` in `src/play/street-name.ts`. Call `at(place)` when the player moves; it returns the name or `undefined`.
- Not done: nothing is shown on screen; that is B2.2.
- Account A needs to know: it remembers the current street, so make one object per player. Anywhere on the road counts as 0 m from its edge, so crossing a wider street does not change the name. Roads with the same name count as one street.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

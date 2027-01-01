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
| S13 | Routes from anywhere on a road | `src/play/routes.ts`, `tests/play/routes.test.ts` | `npx vitest run tests/play/routes.test.ts` | Sonnet | done |
| S14 | Moving along a route | `src/play/follow.ts`, `tests/play/follow.test.ts` | `npx vitest run tests/play/follow.test.ts` | Sonnet | done |
| S15 | Minimap on the page | `src/ui/minimap.ts`, `tests/play/minimap.test.ts` | `npx vitest run tests/play/minimap.test.ts` | Sonnet | done |
| S16 | Performance meter on the page | `src/ui/perf-panel.ts`, `tests/play/perf-panel.test.ts` | `npx vitest run tests/play/perf-panel.test.ts` | Sonnet | done |
| S17 | Button for the view from above | `src/ui/view-button.ts`, `tests/play/view-button.test.ts` | `npx vitest run tests/play/view-button.test.ts` | Sonnet | done |
| S18 | Lighter tests | `tests/play/step-sound.test.ts`, `tests/play/routes.test.ts` | `npx vitest run tests/play/step-sound.test.ts tests/play/routes.test.ts` | Sonnet | todo |
| S19 | Zoom with two fingers | `src/play/pinch.ts`, `tests/play/pinch.test.ts` | `npx vitest run tests/play/pinch.test.ts` | Sonnet | todo |
| S20 | Keep to the right of the road | `src/play/side.ts`, `tests/play/side.test.ts` | `npx vitest run tests/play/side.test.ts` | Sonnet | todo |

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts`, `index.html` or `src/contracts/`. Account A connects them later.

### S18: lighter tests
- Goal: the test of the high sound in `step-sound.test.ts` and the test on the real roads in `routes.test.ts` each take 1.5 to 2 seconds or more. Make them at least 4 times faster, because CI is slower than our computers and stops a test after 5 seconds.
- They must still check the same things: all four surfaces, both sample rates and several seeds, and every pair of road ends. Do not raise the time limit, and do not change `src/`.
- Done when: the pull request gives the times before and after, and shows that each test still fails with a mistake made on purpose: grass as bright as road, and a route that skips a point. Undo the mistakes afterwards.

### S19: zoom with two fingers
- Goal: a function that listens to touches on an element and calls `zoom(pixels)` when two fingers move apart or together, as `listenToWheel` in `src/play/bird.ts` does for the mouse wheel. Positive moves away, so fingers that come together give positive numbers.
- When the distance between the fingers doubles, the distance of the camera halves, at any size of screen. `createBirdCamera` multiplies the distance by `exp(pixels * 0.001)`: write the number with a comment that says where it comes from. Do not edit that file.
- It receives `isActive`, as `listenToWheel` does. It also says whether two fingers are down, so that Account A can stop the view from turning meanwhile.
- A third finger is ignored. Lifting one finger and putting it down elsewhere gives no jump. A cancelled touch, a lost capture or leaving the window ends it. The mouse does nothing.
- Done when: tests cover apart, together, double the distance, one finger, a third finger, a finger that is lifted and comes back, a cancelled touch, and not active.
- Used by the view from above, which has no zoom on phones.

### S20: keep to the right of the road
- Goal: a pure function that takes a route (`readonly Point[]`, as `createRoutes` returns it) and a distance in metres, and returns a route that far to the right of the direction of travel. In Portugal, traffic keeps to the right.
- Straight parts stay parallel to the road. In a bend the lines meet in one corner. A sharp corner or a turn right back must not give a point further than twice the distance from the original corner.
- The start and the end are also moved to the side. Distance 0 gives the same points. Repeated points never give `NaN`, and a route with fewer than two different points comes back as it is.
- Do not change the input. It does not know the width of the road or the walls: Account A chooses a distance that fits.
- Done when: tests cover the four directions, a right and a left bend, a route and its way back on opposite sides, a sharp corner, a turn right back, repeated points, one point, and real routes from `public/data/roads.json` in which every point is at most twice the distance from the original route.
- Used by B4.3.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S17
- Done: `createViewButton(parent, press)` in `src/ui/view-button.ts` returns `{ element, setOpen(open) }`.
- Not done: it is not in the game yet. Account A chooses its place.
- What I saw, over the real village in Edge, at 360 x 640 and 1100 x 620: a white button of 120 x 44 CSS pixels, easy to read on the road, roofs and grass, with a clear ring when reached with Tab. I did not see it on the sky, but its background is almost opaque. With real presses by touch, mouse and keyboard, right over the walking stick, the stick and the view did not react. After a press, the space bar and Enter did nothing.
- Account A needs to know: the button does not change its own text. Call `setOpen` each time the view opens or closes, also with the V key. Do not put it over the resting stick: the stick is drawn on top of it.

### 2027-01-01, S16
- Done: `createPerfPanel(parent)` in `src/ui/perf-panel.ts` returns `{ element, setVisible(visible), update(timeMs, drawCalls, triangles) }`. It is hidden at first.
- Not done: it is not in the game yet. Account A chooses its place and the key that shows it.
- What I saw, over the real village in Edge, at 360 x 640 and 1100 x 620: one line of 296 x 21 CSS pixels that fits on the phone and keeps its width while the numbers change. A touch on it reaches the game.
- Account A needs to know: call `update` in every frame, also while hidden, after `renderer.render`, with `renderer.info.render.calls` and `.triangles`. `perf.ts` gives its text in English, so the panel writes the same numbers in Portuguese; if the order of the text in `perf.ts` changes, change `PARTS` too.

### 2027-01-01, S15
- Done: `createMinimap(parent, world)` in `src/ui/minimap.ts` returns `{ element, update(timeMs, player) }`. Give `update` the time of `setAnimationLoop`.
- Not done: it is not in the game yet. Account A chooses its place.
- What I saw, over the real village in Edge, at 360 x 640 (ratio 3) and 1100 x 620 (ratio 1): a sharp round map with a white edge, the N on top, and the name in white with a dark shadow, easy to read on walls and grass. Without a name nothing moves. A touch on the map reaches the game.
- Account A needs to know: the element is 120 x 176 CSS pixels, with room for three lines, because two street names need them. On a narrow phone the credits take two lines at the top, about 37 pixels: put the map below them. Far landmarks are moved to the edge of the circle here, because `drawMinimap` keeps them in a square.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

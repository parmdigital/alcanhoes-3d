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
| S18 | Lighter tests | `tests/play/step-sound.test.ts`, `tests/play/routes.test.ts` | `npx vitest run tests/play/step-sound.test.ts tests/play/routes.test.ts` | Sonnet | done |
| S19 | Zoom with two fingers | `src/play/pinch.ts`, `tests/play/pinch.test.ts` | `npx vitest run tests/play/pinch.test.ts` | Sonnet | done |
| S20 | Keep to the right of the road | `src/play/side.ts`, `tests/play/side.test.ts` | `npx vitest run tests/play/side.test.ts` | Sonnet | done |
| S21 | Button for the sound | `src/ui/sound-button.ts`, `tests/play/sound-button.test.ts` | `npx vitest run tests/play/sound-button.test.ts` | Sonnet | todo |
| S22 | Play the footsteps | `src/play/step-player.ts`, `tests/play/step-player.test.ts` | `npx vitest run tests/play/step-player.test.ts` | Sonnet | todo |
| S23 | Keep right on roads of any width | `src/play/lane.ts`, `src/play/side.ts`, `tests/play/lane.test.ts`, `tests/play/side.test.ts` | `npx vitest run tests/play/lane.test.ts tests/play/side.test.ts` | Sonnet | todo |

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts`, `index.html` or `src/contracts/`. Account A connects them later.

### S21: button for the sound
- Goal: a button that turns all sound off and on, made with `createButton` from `src/ui/button.ts`, like `src/ui/time-button.ts`. It only reports that it was pressed, and has `show(on)`. It plays nothing and has no position of its own.
- The text and the `aria-label` are in European Portuguese, and say what a press does: "Desligar som" or "Ligar som". The width is the same for both.
- Calling `show` with the same value again does not touch the page.
- Done when: tests cover both texts, a press, a press that does not change the text by itself, and `show` twice with the same value.
- Used by B3.2.

### S22: play the footsteps
- Goal: a small player that receives an `AudioContext` and the `AudioNode` to play into, and has `play(surface)`. It uses the samples of `footstepSound`. Do not edit `step-sound.ts`.
- Make a few different sounds for each surface, at the sample rate of the context, only once. Never the same one twice in a row for a surface.
- If the context is not `running`, `play` does nothing: browsers block sound until the first touch, and the steps must not come all together afterwards. It does not start the context: Account A does that.
- The sounds are provisional, and the human may record real ones. So keep the part that makes the samples separate from the part that plays them.
- Done when: tests with a small stand-in for the context cover each surface, no repeat in a row, samples made only once, the sample rate, and a context that is suspended and then running.
- Not done here: volume by distance, the mute, and who calls it. Used by B3.2.

### S23: keep right on roads of any width
- Goal: a pure function that takes a route from `createRoutes`, the roads and the width of the vehicle, and returns the route moved to the right by a distance that fits each road. Your note in S20 showed why one distance is not enough.
- For each piece of the route, find its road. The distance is a quarter of the width of the road, but the vehicle stays at least 20 cm inside the edge. If that leaves nothing, the distance is 0 and it drives in the middle. With a car of 1.6 m, that is 1 m on a road of 4 m, and 0 on a road of 2 m.
- `keepRight` may also accept one distance for each piece. Its present use, with one number, must give the same result as now, and its present tests stay as they are.
- Where the width changes, the vehicle moves across gradually, never with a jump to the side. A piece that is on no road gets 0.
- Done when: tests cover roads of 2, 4 and 6 m, a change of width on a straight road and in a bend, a way back, a piece on no road, and real routes from `public/data/roads.json` with no `NaN`, where the whole width of the car is on the road along the straight parts. Say in the handoff where that is not so, such as in sharp corners. Each test takes less than 1 second.
- Not done here: two cars that meet on a narrow road. Used by B4.3.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S20
- Done: `keepRight(route, metres)` in `src/play/side.ts`. The result works with `createFollower`.
- Not done: it is not in the game yet, and nobody has seen a car follow it.
- Account A needs to know: (1) The roads are 2 to 6 m wide and the car is 1.6 m, so one distance does not fit all of them. On a road of 4 m, the most common width, more than 1.2 m puts the car over the edge. (2) In a turn of more than 120 degrees the route goes across the road with two points, so the result can have more points than the input. Points less than 1 cm apart are joined.

### 2027-01-01, S19
- Done: `listenToPinch(element, isActive, zoom)` in `src/play/pinch.ts`. Connect it like `listenToWheel`. The function it returns says whether two fingers are zooming now.
- Not done: it is not in the game yet. With a real pinch over the game in Edge, at 360 x 640, the zoom was right, but the view also turned, because nothing stops it yet.
- Account A needs to know: (1) `listenToDrag` has no way to stop in the middle of a touch, so the turning has to be stopped there or undone. (2) In the view from above, the left thumb on the stick and the right thumb turning the view are also two fingers, so they would zoom. Decide which one wins.

### 2027-01-01, S18
- Done: the test of the high sound is 5 times faster, and the one on the real roads 4 times. Times and mistakes made on purpose are in the pull request.
- Not done: other slow tests, which are not in this task.
- Account A needs to know: the test on the real roads now checks each pair of road ends once, half of them in each direction, instead of every pair in both. Almost all of its time was the search itself.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

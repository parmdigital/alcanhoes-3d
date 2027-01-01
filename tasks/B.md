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

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts`, `index.html` or `src/contracts/`. Account A connects them later.

For all three:
- The function receives the parent element, adds its own element to it and returns what is needed to update it, as `createStickView` in `src/ui/touch.ts` does.
- Set the look in the same file. Account A decides where on the screen it goes, so do not set a position, but return the element.
- Text that the player sees is in European Portuguese.
- Test with small stand-ins for the page, as in `tests/play/touch.test.ts`. Also look at it in a browser, wide and as narrow as a phone, with a temporary page that you do not commit. Say in the handoff what you saw.

### S15: minimap on the page
- Goal: a round map with the name of the street below it. It is made once from the roads and landmarks of the `World`, and updated once per frame with the place and heading of the player.
- Use `drawMinimap` and `createStreetNames`. Do not write them again. Without a name, the line stays empty and nothing else moves.
- About 120 CSS pixels wide, showing 150 m. Sharp on phone screens: the canvas has its CSS size times the pixel ratio, at most 2, also when the ratio changes later.
- Draw at most 10 times per second, and not at all if the player has not moved or turned. Change the text only when the name changes.
- It lets touches through, so that the player can still turn the view there. A small N marks north.
- Done when: tests cover the size of the canvas at ratios 1, 2 and 3, a change of ratio, the limit of 10 per second, standing still, and a change of street name.
- Used by B2.2.

### S16: performance meter on the page
- Goal: one small line of text with the result of `createPerfMeter`. It is updated once per frame with the time of that frame in milliseconds, as `setAnimationLoop` gives it, the draw calls and the triangles.
- It works out the duration of the frame itself. The first frame has none.
- Hidden at first. It has a way to show and hide it. While hidden it does not touch the page, but it goes on measuring.
- Change the text at most 4 times per second. The numbers must not make the line jump in width. It lets touches through.
- Done when: tests cover the first frame, the limit of 4 per second, hiding and showing, and a long pause that is not hidden or shortened.
- Used by B2.3.

### S17: button for the view from above
- Goal: a button that calls a function when it is pressed. It receives whether the view from above is open, and its text says what pressing it does: `Ver de cima` or `Voltar à rua`.
- At least 44 by 44 CSS pixels. Readable on grass, on roofs and on the sky. The focus is visible when it is reached with the keyboard.
- After a click it gives the focus back to the page. Otherwise, the space bar or Enter would press it again while the player walks.
- Pressing it must not turn the view or start the walking stick under it.
- It does not listen to the V key and does not change the camera: `src/main.ts` does that.
- Done when: tests cover the press, both texts, the focus after a click, and that the press does not reach what is under the button.
- Used by B2.2.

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

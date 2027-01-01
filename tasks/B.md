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
| S21 | Button for the sound | `src/ui/sound-button.ts`, `tests/play/sound-button.test.ts` | `npx vitest run tests/play/sound-button.test.ts` | Sonnet | done |
| S22 | Play the footsteps | `src/play/step-player.ts`, `tests/play/step-player.test.ts` | `npx vitest run tests/play/step-player.test.ts` | Sonnet | done |
| S23 | Keep right on roads of any width | `src/play/lane.ts`, `src/play/side.ts`, `tests/play/lane.test.ts`, `tests/play/side.test.ts` | `npx vitest run tests/play/lane.test.ts tests/play/side.test.ts` | Sonnet | done |
| S24 | Does the whole car fit along a route | `src/play/clear-route.ts`, `tests/play/clear-route.test.ts` | `npx vitest run tests/play/clear-route.test.ts` | Sonnet | done |
| S25 | Speed of a car in traffic | `src/play/pace.ts`, `tests/play/pace.test.ts` | `npx vitest run tests/play/pace.test.ts` | Sonnet | done |
| S26 | Where people can walk | `src/play/pavement.ts`, `tests/play/pavement.test.ts` | `npx vitest run tests/play/pavement.test.ts` | Sonnet | done |
| S27 | How a person walks up and down | `src/play/stroll.ts`, `tests/play/stroll.test.ts` | `npx vitest run tests/play/stroll.test.ts` | Sonnet | todo |
| S28 | Clothes for the people | `src/play/clothes.ts`, `tests/play/clothes.test.ts` | `npx vitest run tests/play/clothes.test.ts` | Sonnet | todo |

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts`, `index.html` or `src/contracts/`. Account A connects them later.

All three are for B4.3b, people walking. The cars of B4.3a are in the game: `src/play/traffic.ts`.

### S26: where people can walk
- Goal: a pure function that receives the roads, the colliders and the bounds, and returns lines on the calçada where a person can walk up and down. Roads of 5 m or more have a strip of 60 cm on each side (`src/world/roads.ts`). The line is 30 cm inside the edge, one for each side: `keepRight` gives both, with the road and the road turned round.
- Stay 6 m inside the edge of the village. Leave out the parts where `PERSON` (`src/play/walk.ts`) touches a house, a wall or a tree, and the parts on the asphalt of another road, such as at a junction. Cut the line there, and leave out pieces shorter than 15 m.
- Use `isFree` from `src/play/collide.ts` for the colliders, and count every collider as solid at any height. Do not edit other files.
- Done when: tests cover a straight road, a narrow road with no line, a tree that cuts a line in two, a side road that cuts it, and the edge of the village. One more test uses the real village, loaded as `tests/play/clear-route.test.ts` does, and fixes how many lines there are and their total length. Each test takes less than 1 second.
- Also measure and say in the handoff: how near a car from `createTraffic` comes to a person on these lines. By calculation, a car in its lane overlaps a person by about 20 cm on a road of 5 m and 8 cm on one of 5.5 m, and would stop for them. Do not solve it: Account A decides.

### S27: how a person walks up and down
- Goal: a small object that moves one person along a line (`readonly Point[]`) for each frame, and returns the place, the heading and the metres walked, which move the legs. It uses `createFollower`.
- It walks at a calm speed of its own, between 1 and 1.5 m/s, goes to the end, stops for a few seconds, turns round and comes back. It turns gradually, never in one frame.
- It receives the free metres ahead, and stops before something that is nearer than 1 m. After a few seconds of waiting, it turns round and goes back. It never goes through what is in front, also in a very long frame.
- All that is chance comes from a whole number as seed: the same seed gives the same walk. The numbers are invented: keep them together at the top with a comment that says so.
- Done when: tests cover each of these, 20 and 60 frames per second with almost the same walk, a line with one point, and two seeds that differ.
- Not done here: finding what is in front, the height of the ground and the drawing.

### S28: clothes for the people
- Goal: a pure function that takes a whole number and returns how a person looks: the colours of the shirt, the trousers, the skin and the hair or cap, and a height between 1.5 and 1.85 m. The same number always gives the same person.
- The first eight are easy to tell apart, and none has the clothes of the player (`src/play/character.ts`). Everyday colours, not bright ones. They can be seen against the calçada and the walls.
- Nobody is a copy of a real person, and nothing says who they are: no names, jobs or jokes about age or looks.
- Done when: tests cover the same number twice, the first eight all different with a least difference between shirts that the test states, the limits of the height, and large and negative numbers.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S26
- Done: `pavementLines(roads, colliders, bounds)` in `src/play/pavement.ts`. In the real village it gives 36 lines, 2713 m in total. It takes about 0.2 seconds on this computer, so call it once, while the game loads.
- Not done: cars and people do not avoid each other. Lines are also cut in bends so sharp that the middle line leaves the calçada.
- Account A needs to know: I compared the lines with every place of a car on the two loops. 22 of the 36 lines (2010 m) never stop a car, because the cars drive on the other side or on other roads. On the other 14, a car would stop along 15 % of all the metres. Typical (median) gap there between car and person: 28 cm of overlap on roads of 5 m, 9 cm of overlap on 5.5 m, and 4 cm free on 6 m, which is still less than the 10 cm that `traffic.ts` keeps, so the car stops there too. Using only the 22 lines would avoid all of it.

### 2027-01-01, S25
- Done: `nextSpeed(speed, seconds, { bends, end, free })` in `src/play/pace.ts`. Then move the car by the new speed times the seconds.
- Not done: it is not in the game yet, and nobody has seen a car drive like this.
- Account A needs to know: (1) Give all the bends in the next 15 m or more, and keep a bend in the list, with 0 or less metres, until the car is round it. Otherwise it speeds up in the middle. (2) `free` is from the front of the car to what is in front, not from its middle. (3) If there is no room to stop even at 8 m/s each second, the car stops dead at the last moment instead of going through.

### 2027-01-01, S24
- Done: `touchedPlaces(route, nearby, bounds)` in `src/play/clear-route.ts`. It looks every 25 cm. Places that follow each other count as one: the first of them.
- Not done: roads and walls are not corrected.
- Account A needs to know: (1) I looked at each of the 23 roads in both directions, and at 1560 different routes between the road ends, with `keepInLane`. Inside the village the car does not fit at two places, each in one direction only, and touches the corner of a house: Rua de Santa Marta at x = -42, z = -23 (house b-43,-33/2), and Rua Primeiro de Dezembro at x = -147, z = -147 (house b-151,-152). Each lasts about half a metre. (2) Many roads end at the edge of the village, where part of the car is outside. Start and end the routes some metres inside. Of the 1560 routes, 720 are clear. (3) One route takes about 10 ms on this computer, so choose the routes while the game loads.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

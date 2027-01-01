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

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts`, `index.html` or `src/contracts/`. Account A connects them later.

### S24: does the whole car fit along a route
- Goal: a pure function that follows a route with `createFollower`, and returns the places where the car touches a wall, with its place and heading. An empty list means that the route is clear. This answers your notes in S23 about the length of the car and the walls.
- Use `CAR`, `createNearby` and `pushOut` from `src/play/car-body.ts`, which already know the length, the width and the walls. Do not edit that file. `createNearby` is made once, not for each route.
- Look at least every 50 cm along the route, and at both ends. Places that follow each other count as one, with the worst or the first of them: say which.
- Only walls, trees and the edge of the village count. The edge of the road does not: on a bend, passing it a little with the front or the back is fine if nothing is hit.
- Done when: tests cover a clear straight road, a wall across it, a wall that only the front or the back touches in a bend, and a route with one point. One more test uses the real village, loaded as `tests/play/car-village.test.ts` does, with routes from `keepInLane` that go along each road once in each direction. All routes between all road ends would take too long. It fixes the places that are not clear now, so that a change shows up. Each test takes less than 1 second.
- Say in the handoff how many routes you looked at, and where the car does not fit. Do not correct roads or walls: Account A decides.
- Used by B4.3, to choose only routes that are clear.

### S25: speed of a car in traffic
- Goal: a pure function or small object that gives the new speed of a car on a route for one frame. It receives the speed now, the seconds of the frame, a list of the bends ahead (how far each one is and how sharp), how far it is to the end, and the free metres to whatever is in front, if anything.
- On a clear straight road it goes up gradually to 30 km/h. Before a bend it slows in time, down to about 10 km/h in a right angle. It looks at all the bends in the list, not only the next one: in the village, a sharper bend often follows less than 12 m after another, and 12 m is what it takes to slow from 30 to 10 km/h. It stops at the end of the route.
- Behind something, it stops at least 2 m before it, and starts again when the way is free. It never goes backwards.
- Comfortable: it gains at most 1.5 m/s each second and loses at most 2.5. Only when something appears too near may it brake harder, up to 8. The numbers are invented: keep them together at the top with a comment that says so.
- The result is almost the same at 20 and at 60 frames per second. A very long frame, such as after a hidden tab, never makes it pass what is in front.
- Done when: tests cover each of these, a gentle bend with a sharp one 5 m after it, where it brakes comfortably for both, and a line of three cars in which the first one stops: none touches another.
- Not done here: finding what is in front, and two cars that meet on a narrow road. Used by B4.3.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S25
- Done: `nextSpeed(speed, seconds, { bends, end, free })` in `src/play/pace.ts`. Then move the car by the new speed times the seconds.
- Not done: it is not in the game yet, and nobody has seen a car drive like this.
- Account A needs to know: (1) Give all the bends in the next 15 m or more, and keep a bend in the list, with 0 or less metres, until the car is round it. Otherwise it speeds up in the middle. (2) `free` is from the front of the car to what is in front, not from its middle. (3) If there is no room to stop even at 8 m/s each second, the car stops dead at the last moment instead of going through.

### 2027-01-01, S24
- Done: `touchedPlaces(route, nearby, bounds)` in `src/play/clear-route.ts`. It looks every 25 cm. Places that follow each other count as one: the first of them.
- Not done: roads and walls are not corrected.
- Account A needs to know: (1) I looked at each of the 23 roads in both directions, and at 1560 different routes between the road ends, with `keepInLane`. Inside the village the car does not fit at two places, each in one direction only, and touches the corner of a house: Rua de Santa Marta at x = -42, z = -23 (house b-43,-33/2), and Rua Primeiro de Dezembro at x = -147, z = -147 (house b-151,-152). Each lasts about half a metre. (2) Many roads end at the edge of the village, where part of the car is outside. Start and end the routes some metres inside. Of the 1560 routes, 720 are clear. (3) One route takes about 10 ms on this computer, so choose the routes while the game loads.

### 2027-01-01, S23
- Done: `keepInLane(route, roads, vehicleWidth)` in `src/play/lane.ts`. `keepRight` also accepts a list with one distance for each piece. Where the distance changes, it moves 1 m across for every 5 m ahead, always beside the wider road.
- Not done: it is not in the game yet, and nobody has seen a car follow it. I checked the width of the car on the line, not its length: in a bend, the front or the back may pass the edge.
- Account A needs to know: I checked the routes between all the road ends, in both directions, with a car of 1.6 m. In sharp corners too, the whole width is on a road, except at one place, about x = 9, z = 108, where the road without a name meets Rua dos Combatentes da Grande Guerra. There it is half a centimetre over the edge. This uses the widths in `roads.json`, and does not look at walls.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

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
| S29 | Photos without GPS | `tools/photo.ts`, `tools/clean-photos.ts`, `tests/world/photo.test.ts` | `npx vitest run tests/world/photo.test.ts` | Sonnet | todo |
| S30 | Size and credits | `tools/publish-check.ts`, `tests/world/publish-check.test.ts` | `npx vitest run tests/world/publish-check.test.ts` | Sonnet | todo |
| S31 | How loud the other cars are | `src/play/car-noise.ts`, `tests/play/car-noise.test.ts` | `npx vitest run tests/play/car-noise.test.ts` | Sonnet | todo |

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts`, `index.html` or `src/contracts/`. Account A connects them later.

S27 (how a person walks) and S28 (clothes) were withdrawn: Account A had already built both for B4.3b. Their numbers are not used again.

### S29: photos without GPS
- Goal: a tool that copies the JPEG photos of `data/private/` to `data/reference/` without the hidden data: GPS, date, camera, comments and small previews. The human runs it with `node tools/clean-photos.ts`. It sends nothing anywhere.
- `tools/photo.ts` has the pure part: bytes in, clean bytes out. Keep only what the picture needs, and leave out every other part, also one it does not know: so nothing hidden slips through. Leave out all that comes after the end of the picture too, because phones put more data there. The picture itself is copied byte for byte, not compressed again.
- Keep the colour profile (ICC) and which side is up. Write that side in a new, small EXIF part with nothing else in it. Without it, many phone photos would lie on their side.
- `tools/clean-photos.ts` never changes, moves or deletes an original, and never writes over a file that is already there. The copies get new names, `photo-001.jpg` and so on, because a file name can hold a date or a place. It prints which copy comes from which original.
- A file that is not a JPEG (such as HEIC from an iPhone) or is damaged gets a clear message and no copy. The others go on.
- At the end it always prints that faces and number plates are still there, and that the human must blur them before Claude looks at the copies.
- Tests use small made-up bytes, and a folder from `mkdtemp` outside the repo. Never put a real photo in the repo, and do not open `data/private/`.
- Done when: tests cover GPS, a comment, a preview, an unknown part, data after the end, each of the 8 sides in both byte orders, the colour profile, a broken file, a HEIC file, an original that stays the same, and a copy that already exists.

### S30: size and credits
- Goal: a check that fails when the game grows too big, or when a data file has no credit. It runs with the other tests, so CI does it for every pull request. Do not change CI or `package.json`.
- Size: all files in `public/` together are at most 14 MB. The plan allows 15 MB for the first download, and the last one is for the program, which is about 0.65 MB today. Count the real bytes, not compressed. 1 MB is 1,000,000 bytes.
- Credits: each file in `public/`, and each file directly in `data/`, has its full path in a row of the table in `CREDITS.md`. Leave out the folders `data/raw/`, `data/private/` and `data/reference/`: they are not in Git, and CI does not have them. A path in the text outside the table does not count.
- Also fail when `CREDITS.md` names a file in `public/` or directly in `data/` that does not exist.
- The messages say which file it is and what to do. If the real repo fails, do not change `CREDITS.md`: write it in the handoff.
- Done when: tests with made-up lists cover a file that is too much, a missing row, a path that is only part of a longer path, a row without a file, and Windows paths with `\`. One more test checks the real repo.

### S31: how loud the other cars are
- Goal: a pure function for the sound of the four other cars. It receives where the ears are and which way they look, and for each car the place and the speed. It returns for each car the volume from 0 to 1, the side from -1 (left) to 1 (right) for a `StereoPannerNode`, and how high it sounds.
- Near is louder. Further than about 60 m is exactly 0, and it gets there smoothly, without a step. A car that stands still is softer than one that drives, as `createEngine` in `src/play/sound.ts` does. Together, the cars are never louder than 1.
- The side changes smoothly when a car passes close by or through the middle: no jump from left to right. A car straight ahead or behind is in the middle.
- Headings are in radians, clockwise from north; x is east and z is south. All numbers are invented: keep them together at the top with a comment that says so.
- Done when: tests cover each of these, a car exactly where the ears are, all four directions to look, and that no result is ever `NaN`.
- Not done here: playing it. Account A connects it to `src/play/sound.ts`.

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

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
| S29 | Photos without GPS | `tools/photo.ts`, `tools/clean-photos.ts`, `tests/world/photo.test.ts` | `npx vitest run tests/world/photo.test.ts` | Sonnet | done |
| S30 | Size and credits | `tools/publish-check.ts`, `tests/world/publish-check.test.ts` | `npx vitest run tests/world/publish-check.test.ts` | Sonnet | done |
| S31 | How loud the other cars are | `src/play/car-noise.ts`, `tests/play/car-noise.test.ts` | `npx vitest run tests/play/car-noise.test.ts` | Sonnet | done |
| S32 | Copy only the new photos | `tools/clean-photos.ts`, `tests/world/photo.test.ts` | `npx vitest run tests/world/photo.test.ts` | Sonnet | todo |
| S33 | Target on the minimap | `src/ui/minimap-draw.ts`, `tests/play/minimap-draw.test.ts` | `npx vitest run tests/play/minimap-draw.test.ts` | Sonnet | todo |
| S34 | Box for the mission | `src/ui/mission-panel.ts`, `tests/play/mission-panel.test.ts` | `npx vitest run tests/play/mission-panel.test.ts` | Sonnet | todo |
| S35 | Stopwatch with the best time | `src/play/stopwatch.ts`, `tests/play/stopwatch.test.ts` | `npx vitest run tests/play/stopwatch.test.ts` | Sonnet | todo |

One task at a time, in this order. Only the files in the table, no new library, no change to `src/main.ts`, `index.html` or `src/contracts/`. Account A connects them later.

S27 (how a person walks) and S28 (clothes) were withdrawn: Account A had already built both for B4.3b. Their numbers are not used again.

S33, S34 and S35 are loose parts for the missions (B4.1 and B4.2). Do not design the missions, and do not invent names, places or history of the village: tests use obviously made-up text.

### S32: copy only the new photos
- Goal: a second run of `node tools/clean-photos.ts` copies only photos that it has not copied before. Today it copies all of them again, so copies with faces appear next to the ones that the human has blurred. The photos of the church come soon.
- Know a photo by its content (SHA-256 of the original, with `node:crypto`), not by its name: a photo that was renamed or moved is not new, and the same photo twice gives one copy.
- Keep a small list in `data/reference/`, which is not in Git. It holds only each hash and the name of its copy. Never the name of the original, because that can hold a date or a place. Add to it after each copy, so that a run that stops halfway loses nothing that was finished.
- A photo on the list is skipped, also when the human changed, renamed or deleted its copy. Print which ones were skipped, and how to get a new copy of one.
- If there are copies named `photo-….jpg` but the list is missing or cannot be read, make no copies, and say clearly what the human can do. Do not guess.
- This is the case today: the human's folder already has copies, some of them blurred, and no list. So add `node tools/clean-photos.ts --mark-as-copied`: it puts every photo that is now in `data/private/` on the list, and copies nothing. It first says how many there are, and that it is only right when all of them have been copied before. The message for a missing list names this command.
- All the rest of S29 stays: originals never change, nothing is written over, a bad file does not stop the others, and the warning about faces and number plates is always the last line.
- Done when: tests cover a second run, a new photo beside old ones, a renamed original, the same photo twice, a blurred copy that stays as it is, a deleted copy, a missing list, a broken list, and `--mark-as-copied` followed by a run with one new photo. Use made-up bytes in a folder from `mkdtemp`. Do not open `data/private/` or `data/reference/`.

### S33: target on the minimap
- Goal: a new kind of `Mark`, `"target"`, for the place where a mission sends the player. Marks that are far away already stay on the edge in the right direction: do not build that again.
- It has its own shape, such as a flag, and its own colour. It must be easy to tell from the house, the car, the landmarks, the player and the roads, also for people who do not see red and green well: so by its shape, not only by its colour.
- It is as large as the other marks and stays inside the same circle, outline included.
- Done when: tests cover the shape, the colour, its place near and far, and that the house and the car are drawn exactly as before. Look at it in a real browser at 120 px, on a page of your own outside the repo, and say in the handoff how it looks.

### S34: box for the mission
- Goal: `createMissionPanel(parent)` shows the title of the mission, what to do now, and how far it is. Follow `src/ui/perf-panel.ts`: it returns its `element`, which has no position of its own on the page, and is hidden until there is something to show.
- The distance is optional and comes in metres. Below 1 km, show steps of 10 m ("120 m"), and from there "1,2 km". Very near is never "0 m". Something that is not a number is not shown.
- A time is also optional. It comes as text that is ready to show, and its digits are all equally wide, so that the box does not shake.
- Texts are in Portuguese and come from outside. Put them on the page with `textContent`, never as HTML.
- It must be easy to read on a phone in the sun and at night, at most 280 px wide and also right on a screen of 320 px. Long words and titles wrap. It never catches a touch, because the player turns the view there.
- Touch the page only when something changes. A screen reader hears a new title or a new thing to do, but not each change of the distance or the time.
- Done when: tests cover each of these that can be tested without a browser, as `tests/play/perf-panel.test.ts` does. Look at it in a real browser at 320 px.

### S35: stopwatch with the best time
- Goal: a stopwatch for a time trial, without the page. It starts, pauses, goes on, stops and starts again from zero. It receives the seconds of each frame from outside and never reads the clock itself. So time does not pass while the game is paused or the tab is hidden.
- Ignore a frame that is negative, `NaN` or endless. Calls in a strange order, such as stopping twice or going on without a pause, never break it or count time twice.
- It keeps the best time of each course, under a name that comes from outside. On stopping it says the time, the best time and whether it is a new best. Equal is not new. A time of 0 never counts as a best. Giving up is not finishing, and keeps nothing.
- Store it in the browser the way `src/play/detail.ts` does: the store comes as a parameter, and the game goes on when it is blocked, full, or holds something that is not a time. Nothing leaves the device.
- One function writes a time as "1:23,4". It rounds down, so that the text never shows 60 seconds, and it also works above an hour.
- Done when: tests cover each of these, and two courses that do not mix.

## Handoff (newest first, keep the last 3)

### 2027-01-01, S31
- Done: `carNoises(ears, cars)` in `src/play/car-noise.ts` returns `{ volume, side, pitch }` for each car, in the same order.
- Not done: it is not in the game yet, and nobody has listened to it.
- Account A needs to know: (1) `pitch` is for `playbackRate`, and uses the same numbers as `createEngine`. They are written in both files, so change them together. (2) The volume does not include `VOLUMES.engine`. The limit of 1 is only for the other cars, without the car of the player. (3) Start the four loops at different places, for example with `source.start(0, offset)`. Otherwise, cars at the same speed may sound like a single one.

### 2027-01-01, S30
- Done: `tests/world/publish-check.test.ts` fails when `public/` is over 14 MB, when a file has no row in the table of `CREDITS.md`, or when a row names a file that does not exist. The real repo passes: 0.28 MB and 9 files.
- Not done: it checks that there is a row, not that the licence in it is right.
- Account A needs to know: a row must give the full path of each file. A folder or `*.png` is not enough, and every picture, sound and icon in `public/` needs its own path. Files on the computer count too, also before they are in Git.

### 2027-01-01, S29
- Done: `node tools/clean-photos.ts` copies the JPEG photos of `data/private/`, also from folders inside it, to `data/reference/` without hidden data. I ran it on made-up pictures outside the repo: the picture was the same, point by point, and the right side was up.
- Not done: no real phone photo has been tried, and I did not open `data/private/`. Faces and number plates stay: the human blurs them.
- Account A needs to know: (1) Each run copies all the originals again, with new numbers. So before a second run, move the photos that are done out of `data/private/`. Otherwise, copies that are not blurred appear next to the blurred ones. (2) The colour profile stays whole. It can name who made the phone or the screen, but not the place or the day of the photo. (3) Only a check of the whole compressed picture could find data hidden inside it. This tool does not do that.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Account A needs to know:

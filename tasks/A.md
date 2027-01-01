# Tasks for Mestre (Account A, coordinator)

Only Account A edits this file. The letter in an ID says the area, not who does it: A = world, B = play. Status: `todo`, `doing`, `done`, `blocked`. Set `done` inside the pull request: merged means done.
Details of each task: `docs/en/02_PLAN.md`.

| ID | Task | Needs | Model | Status |
|---|---|---|---|---|
| A0.1 | Repo skeleton, scripts, CI | - | Sonnet | done |
| A0.2 | World contract and mock world | A0.1 | Opus | done |
| A1.1 | Streets and buildings converter | G0, H1 | Sonnet | done |
| A1.2 | Roads and plain buildings | A1.1 | Sonnet | done |
| A1.3 | Collision shapes | A1.2 | Sonnet | done |
| A2.1 | Real terrain from LiDAR | G1, H2 | Opus | done |
| A2.2 | Building heights and roofs | A2.1 | Sonnet | done |
| A2.3 | Missing buildings report | A2.2 | Sonnet | done |
| A2.4 | Correct the roads with LiDAR and photo | A2.3 | Opus | done |
| A3.1 | Facade materials | G2, H3 | Sonnet | done |
| A3.2a | Roof tiles, eaves and calçada | A3.1 | Opus | done |
| A3.2b | Garden walls | A3.2a | Opus | done |
| A3.3 | Trees | G2 | Opus | done |
| A4.1 | First landmark, end to end | G3, H4 | Opus | todo |
| A4.2 | Remaining landmarks | A4.1 | Sonnet | todo |
| A5.1 | Compress models and textures | G4 | Sonnet | todo |
| B0.1 | Review the world contract | A0.2 pull request open | Opus | done |
| B1.1 | Walking character on the mock world | G0 | Sonnet | done |
| B1.2 | Third-person camera | B1.1 | Sonnet | done |
| B1.3 | Touch controls | B1.1 | Sonnet | done |
| B2.1 | Car | G1, A2.4 | Opus | done |
| B2.2 | Minimap | G1 | Sonnet | done |
| B2.3 | Performance meter | G1 | Sonnet | done |
| B2.4 | View from above, asked by the human | G1 | Opus | done |
| B2.5 | Find the way back, and zoom on phones, asked by the human | B2.1 | Opus | done |
| B3.1a | Sun, sky, day and night | G2 | Opus | done |
| B3.1b | Shadows | B3.1a | Opus | done |
| B3.2 | Sound | G2 | Opus | done |
| B3.3 | Quality settings | B2.3, B3.1b | Sonnet | todo |
| B4.1 | Mission system | G3 | Opus | todo |
| B4.2 | Four missions | B4.1 | Sonnet | todo |
| B4.3 | People and traffic | G3 | Sonnet | todo |
| B5.1 | Phone and browser tests | A5.1 | Sonnet | todo |
| B5.2 | Credits and privacy check | B5.1 | Opus | todo |

## Handoff (newest first, keep the last 3)

### 2027-01-01, B3.2
- Done: footsteps, the engine of the car, birds by day, crickets at night and a bell at each hour from 7 to 22 (`src/play/sound.ts`, `ambience.ts`, `made-sounds.ts`). All are made from numbers. The button (or M) turns everything off, and the game remembers it. The human saw the frame rate with the shadows of B3.1b on the phone, and it was fine.
- Not done: no person has listened to it yet, only measured. All sounds are provisional: the human may record real ones, and they can take the place of the buffers in `createSound`. The bell is invented and is the same everywhere, until the church is a landmark (A4.1).
- Next step: the human listens on the phone. Then B3.3 (quality) or A4.1 (first landmark, needs G3 and H4).

### 2027-01-01, B3.1b
- Done: houses, eaves, garden walls and trees give shadows up to 80 m around the player (`src/play/shadows.ts`). They are drawn again only after 8 m or when the sun has turned 0.15 degrees, about every 0.6 s. The person and the car have a soft spot on the ground (`src/play/blob.ts`). `?shadows=off` leaves the shadows of the sun out. The human saw the sunset, the night and the frame rate of B3.1a on the phone, and all were fine.
- Not done: shadows in the view from above (too many triangles), of the person, the car and hills. The worst place in the village has 464,000 triangles while the shadows are drawn, so there is little room left. The frame rate on a real phone is not known yet.
- Next step: the human compares the phone with and without `?shadows=off`. Then B3.2 (sound) or B3.3 (quality, which can turn the shadows off on slow phones).

### 2027-01-01, B3.1a
- Done: sun, sky, day and night. A day takes 24 minutes and starts at 15:30 (`src/play/clock.ts`). The sun follows its real path on 22 September, so that it sets in the west. `src/play/daylight.ts` draws the sky, the lights and the fog that hides the end of the ground. The time button (or T) goes to morning, afternoon, sunset or night. The human saw the frame rate with the trees of A3.3 on the phone, and it was fine.
- Not done: shadows, the moon, stars, clouds, street lamps and lit windows. The frame rate on a real phone is not known yet.
- Next step: the human checks the sunset from the main square and the frame rate on the phone. Then B3.1b: shadows up to about 80 m around the player, only in the street. From above they would pass 500,000 triangles.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- The helper needs to know:

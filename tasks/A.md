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
| B3.3 | Quality settings | B2.3, B3.1b | Opus | done |
| B4.1 | Mission system | G3 | Opus | todo |
| B4.2 | Four missions | B4.1 | Sonnet | todo |
| B4.3 | People and traffic | G3 | Sonnet | todo |
| B5.1 | Phone and browser tests | A5.1 | Sonnet | todo |
| B5.2 | Credits and privacy check | B5.1 | Opus | todo |

## Decisions for B4.3 (traffic)
From the review of S23, S24 and S25. Details of each function: the handoff in `tasks/B.md` and its pull requests.

1. Routes start and end 6 m inside the edge of the village. Measured between the road ends moved in like that, 1761 of 2056 routes are clear.
2. Use only routes for which `touchedPlaces` returns an empty list. Choose a few while the game loads: each takes about 10 ms. Do not change roads or houses to make room: they come from measurements. The car touches a house in Rua de Santa Marta (x = -42, z = -23) and in Rua Primeiro de Dezembro (x = -147, z = -147), each in one direction only.
3. Give `nextSpeed` all the bends in the next 15 m, and keep each one in the list, with 0 or less metres, until the car is round it.
4. Start with few cars, on routes that share no narrow road, because nothing handles two cars that meet there.

## Handoff (newest first, keep the last 3)

### 2027-01-01, B3.3
- Done: three levels, chosen by the game (`src/play/detail.ts`, with the chooser of S7). They change the sharpness (2, 1.5 or 1) and the shadows (full, simple or off). Everyone starts on high, except devices with fewer than 4 cores or at most 2 GB. The last level is kept for a week. `?quality=low`, `medium` or `high` keeps one level, and the meter shows it. The human listened to the sounds of B3.2, and they were fine.
- Not done: no real slow phone has been tried, only a slowed-down Chrome. Hiding far doors, windows and trees saves only about 5% of the triangles, so no level does it. If low is still too slow, simplify the ground (127,000 triangles).
- Next step: phase 3 is done. G3: a neighbour recognises the village (human), and H4: the landmark list and photos (human). A4.1, B4.1 and B4.3 wait for G3.

### 2027-01-01, B3.2
- Done: footsteps, the engine of the car, birds by day, crickets at night and a bell at each hour from 7 to 22 (`src/play/sound.ts`, `ambience.ts`, `made-sounds.ts`). All are made from numbers. The button (or M) turns everything off, and the game remembers it. The human saw the frame rate with the shadows of B3.1b on the phone, and it was fine.
- Not done: no person has listened to it yet, only measured. All sounds are provisional: the human may record real ones, and they can take the place of the buffers in `createSound`. The bell is invented and is the same everywhere, until the church is a landmark (A4.1).
- Next step: the human listens on the phone. Then B3.3 (quality) or A4.1 (first landmark, needs G3 and H4).

### 2027-01-01, B3.1b
- Done: houses, eaves, garden walls and trees give shadows up to 80 m around the player (`src/play/shadows.ts`). They are drawn again only after 8 m or when the sun has turned 0.15 degrees, about every 0.6 s. The person and the car have a soft spot on the ground (`src/play/blob.ts`). `?shadows=off` leaves the shadows of the sun out. The human saw the sunset, the night and the frame rate of B3.1a on the phone, and all were fine.
- Not done: shadows in the view from above (too many triangles), of the person, the car and hills. The worst place in the village has 464,000 triangles while the shadows are drawn, so there is little room left. The frame rate on a real phone is not known yet.
- Next step: the human compares the phone with and without `?shadows=off`. Then B3.2 (sound) or B3.3 (quality, which can turn the shadows off on slow phones).

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- The helper needs to know:

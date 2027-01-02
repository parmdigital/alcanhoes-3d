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
| A4.1 | First landmark, end to end: Igreja de Santa Marta | G3, H4 | Opus | todo |
| A3.4 | Make the map 150 m wider to the west | A4.1, the human to start it | Opus | todo |
| A4.2a | Second landmark: Fonte de Santa Marta | A4.1, A3.4 | Opus | todo |
| A4.2b | Remaining landmarks | A4.2a | Sonnet | todo |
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
| B4.3a | Cars in the streets | The human allowed it before G3 | Opus | done |
| B4.3b | People walking | B4.3a. The human allowed it before G3 | Opus | done |
| B5.1 | Phone and browser tests | A5.1 | Sonnet | todo |
| B5.2 | Credits and privacy check | B5.1 | Opus | todo |

## Decisions for B4.3 (traffic)
From the review of S23, S24 and S25. Details of each function: the handoff in `tasks/B.md` and its pull requests.

1. Routes start and end 6 m inside the edge of the village. Measured between the road ends moved in like that, 1761 of 2056 routes are clear.
2. Use only routes for which `touchedPlaces` returns an empty list. Choose a few while the game loads: each takes about 10 ms. Do not change roads or houses to make room: they come from measurements. The car touches a house in Rua de Santa Marta (x = -42, z = -23) and in Rua Primeiro de Dezembro (x = -147, z = -147), each in one direction only.
3. Give `nextSpeed` all the bends in the next 15 m, and keep each one in the list, with 0 or less metres, until the car is round it.
4. Start with few cars, on routes that share no narrow road, because nothing handles two cars that meet there.

## Details for A4.1, A3.4 and A4.2a (landmarks)
The human chose the church first and the Fonte de Santa Marta second. The church is in the centre of the map of today. The fountain is outside it, because the map ends at x = -250.

**A4.1, the church.** On OpenStreetMap it is a building near x = -17, z = -10, without a name.
- Its name is Igreja Matriz de Santa Marta, confirmed by the human on 2027-01-02. Show "Igreja de Santa Marta" in the game. Sources: https://pt.wikipedia.org/wiki/Alcanh%C3%B5es and https://gcatholic.org/churches/europe-south/105904, whose location is about 16 m from the middle of our building.
- The only photo so far is a reflection in a round traffic mirror. It seems to show this church, and the human has not confirmed it: a white gable, a bell tower, stone corners, round trees, and a white wall with a blue band around it. A curved reflection is not enough to build from.
- Missing (H4): photos of the front, both sides, the back, the tower and bells from near, the door and windows, the wall and the trees. An overcast day is best.
- The size and height come from the outline and the LiDAR. The bell of B3.2 can then sound from the tower.

**A3.4, the map.** Move `minX` of `AREA` (`src/world/map-file.ts`) from -250 to -400. The other three sides stay.
- The LiDAR and the OpenStreetMap file in `data/raw/` already reach that far. Check that the aerial photo does too.
- Run all the converters again. Roads, missing buildings, walls and trees in the new part need the same corrections and review by the human as the rest. What is there now must not change by accident: compare the files before and after.
- Look for code and tests that expect a square map or its centre at 0: minimap, view from above, fog, shadows, loops of the cars, lines of the people.
- It is 30% more ground. Measure triangles and download size before and after, and the human looks at the frame rate on the phone before A4.2a starts.

**A4.2a, the fountain.** Measured by eye on the LiDAR relief, to about 1 m. Measure again before building.
- Centre near x = -357, z = 82, beside a junction. About 14 m x 9 m, with the long side from north-west to south-east.
- Corners near (-360, 75), (-348, 82), (-353, 90) and (-365, 82). Tall trees at the north-west end.
- The coordinates that the human gave, 39.295532 N, 8.662211 W, are in the vineyard about 60 m away. The human has not confirmed the place on the relief yet: ask first.
- From the photos: white walls with a blue band below, and a lower wall that divides the entrance. At the north-west end, a curved white front with a blue edge, a stone plate that says "Fonte de Santa Marta 1949", a small tile sign "Água não controlada", a spout, and a white block with a stone lid on a blue step. Beside it, a blue and white tile panel. A long tank with a pale stone edge and dark water. Grey paving blocks. A weeping willow hangs over the wall, with a taller tree behind it.
- Missing: one real measure, such as the height of the wall or the width of the tank, and photos of the entrance, of the outside, and of the tile panel without branches in front.

All photos stay outside Git, with faces and number plates covered before use. Nobody in them is a model for a character.

## Handoff (newest first, keep the last 3)

### 2027-01-01, B4.3b
- Done: eight people walk up and down, each on their own part of the calçada (`src/play/strolls.ts`, `src/play/people.ts`). They never meet, never cross a road and are never where a car drives. They stop for the player, and turn back after 4 s. The car of the player brakes by itself before a person, forwards, backwards and in bends (`slowForPeople` in `src/play/car.ts`). A person is 6 draw calls now, not 8. `?people=off` leaves them out. The human saw 30 fps or more on the phone with the cars of B4.3a.
- The human tried it on the phone with cars and people: 30 fps or more, and the car brakes before a person.
- Not done: no talking, no children or animals, and not fewer people at night.
- Next step: A4.1 and B4.1 wait for G3 (a neighbour recognises the village) and A4.1 also for H4 (landmark photos).

### 2027-01-01, B4.3a
- Done: four cars drive round on two loops (`src/play/loop.ts`, `src/play/traffic.ts`). They stop for the player, the car of the player and each other, and are solid. A simulated driver makes each loop when the game loads, because no car can follow the sharp corners of the lanes. Of all 114 ways round, these two fit and never meet, so nothing has to handle two cars that meet. A car that waits 20 s goes on somewhere else, if the player is over 120 m from both places. The body of a car is one shape now (6 draw calls, not 18). `?traffic=off` leaves the cars out. S25 was reviewed: fine.
- Not done: no real phone has been tried. No lights at night, no engine sound of the other cars, and they are not on the minimap.
- Next step: the human looks at the frame rate on the phone. Then B4.3b: eight people on the calçada of the streets of 5 m or more. 30 cm inside the edge, nobody touches a wall, in 2900 m measured.

### 2027-01-01, B3.3
- Done: three levels, chosen by the game (`src/play/detail.ts`, with the chooser of S7). They change the sharpness (2, 1.5 or 1) and the shadows (full, simple or off). Everyone starts on high, except devices with fewer than 4 cores or at most 2 GB. The last level is kept for a week. `?quality=low`, `medium` or `high` keeps one level, and the meter shows it. The human listened to the sounds of B3.2, and they were fine.
- Not done: no real slow phone has been tried, only a slowed-down Chrome. Hiding far doors, windows and trees saves only about 5% of the triangles, so no level does it. If low is still too slow, simplify the ground (127,000 triangles).
- Next step: phase 3 is done. G3: a neighbour recognises the village (human), and H4: the landmark list and photos (human). A4.1, B4.1 and B4.3 wait for G3.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- The helper needs to know:

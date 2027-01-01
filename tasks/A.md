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
| A3.1 | Facade materials | G2, H3 | Sonnet | todo |
| A3.2 | Roof tiles, calçada, walls | A3.1 | Sonnet | todo |
| A3.3 | Trees and vines | G2 | Sonnet | todo |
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
| B3.1 | Sun, sky, day and night | G2 | Sonnet | todo |
| B3.2 | Sound | G2 | Sonnet | todo |
| B3.3 | Quality settings | B2.3, B3.1 | Sonnet | todo |
| B4.1 | Mission system | G3 | Opus | todo |
| B4.2 | Four missions | B4.1 | Sonnet | todo |
| B4.3 | People and traffic | G3 | Sonnet | todo |
| B5.1 | Phone and browser tests | A5.1 | Sonnet | todo |
| B5.2 | Credits and privacy check | B5.1 | Opus | todo |

## Handoff (newest first, keep the last 3)

### 2027-01-01, B2.1
- Done: one car, parked near the start. E or a button gets in and out, the walking keys and the stick drive it, and the space bar brakes. Everything about how it feels is in `DRIVING` in `src/play/car.ts`. In the tests a driver goes along every street in both directions, and through every corner, except Beco do Forno.
- Not done: no sound, no traffic, no driver to be seen in the car. People on foot are never in its way, because there are none yet. Nobody has felt it on a real phone.
- Next step: G2, with the human at the wheel, also on a phone. The car button is under the right thumb, in `index.html`. The minimap follows the car while the player drives.

### 2027-01-01, B2.2 and B2.3
- Done: the minimap with the street name, the button for the view from above and the performance meter are on the screen. P shows and hides the meter. `?perf` in the address shows it from the start, for phones. The places are in `index.html`.
- Not done: the human has not seen them on a real phone. On a phone, the view from above still has no zoom. From above, the map goes on showing where the person stands.
- Next step: B2.1, then G2.

### 2027-01-01, A2.4
- Done: all 23 roads have a measured centre line and width, in `data/road-corrections.json`. `npm run map` applies them, and stops if the map has changed. `npm run buildings` cuts away the parts of outlines that are on a road (`tools/trim.ts`), because many outlines on the map reach over the street. 594 buildings now.
- Not done: the car park and the squares are still grass. Each road has one width, so it can be narrower or wider in places. Two roads meet 3 m outside the area, so the game joins them on its edge, at -90, -249.9.
- Next step: B2.1. A car with a radius of 1 m reaches everything except 33 m of Beco do Forno, which is about 2 m wide in reality.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- The helper needs to know:

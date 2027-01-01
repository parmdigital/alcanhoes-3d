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
| B2.5 | Find the way back, and zoom on phones, asked by the human | B2.1 | Opus | done |
| B3.1 | Sun, sky, day and night | G2 | Sonnet | todo |
| B3.2 | Sound | G2 | Sonnet | todo |
| B3.3 | Quality settings | B2.3, B3.1 | Sonnet | todo |
| B4.1 | Mission system | G3 | Opus | todo |
| B4.2 | Four missions | B4.1 | Sonnet | todo |
| B4.3 | People and traffic | G3 | Sonnet | todo |
| B5.1 | Phone and browser tests | A5.1 | Sonnet | todo |
| B5.2 | Credits and privacy check | B5.1 | Opus | todo |

## Handoff (newest first, keep the last 3)

### 2027-01-01, A3.2b
- Done: 27 garden walls, 310 m, in `public/data/walls.json`. `npm run walls` measures them from the list in `tools/decisions.ts`, which the human saw on a map. They are solid and follow the ground (`src/world/garden-walls.ts`). Houses get no door right behind one.
- Not done: six places that were not clear (on the map they had the numbers 19, 33, 37, 39, 41 and 44), walls under trees or against houses, and gates. The thickness, 20 cm, and the colours are invented.
- Next step: A3.3, trees and vines.

### 2027-01-01, A3.2a
- Done: sloping roofs have clay tiles (`src/world/tiles.ts`) and eaves (`src/world/eaves.ts`). Streets that are 5 m wide or more have a strip of calçada on both sides, inside the measured width and level with the asphalt (`src/world/roads.ts`). The human saw the colours and the frame rate of A3.1 on the phone, and both were fine.
- Not done: flat roofs are plain, because the data does not say what is on them. Which roof has which colour is invented. The human saw it on the phone: the frame rate and the look are fine.
- Next step: A3.2b. In the LiDAR, 74 pieces of wall along the streets are clear, about 360 m. Compare them with the aerial photo, because hedges and cars look alike. Walls are solid, so the car has to be tested on every street again.

### 2027-01-01, A3.1
- Done: each house has its own wall colour, painted band, doors and windows. Everything about how they look is in `src/world/styles.ts`, and where doors and windows go is in `src/world/openings.ts`. The colours come from 21 photos on Mapillary, looked at by hand. Nothing was downloaded for the project.
- Not done: the photos show only the main street, so the colours of the other streets are a guess. H3 is still open. The church and the market are plain until A4. Roofs and pavements are A3.2. The frame rate on a real phone is not known yet.
- Next step: the human checks the colours and the frame rate on the phone, then A3.2.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- The helper needs to know:

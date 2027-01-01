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
| B2.1 | Car | G1 | Opus | todo |
| B2.2 | Minimap | G1 | Sonnet | todo |
| B2.3 | Performance meter | G1 | Sonnet | todo |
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

### 2027-01-01, B2.4
- Done: V opens and closes a view from above. Drag turns it, the wheel zooms, and the walking keys move it while the person stands still.
- Not done: no button for phones, and nothing on the screen tells the player about the key.
- Next step: B2.2 can add the button next to the minimap.

### 2027-01-01, A2.3
- Done: `npm run missing` lists the roofs of the LiDAR that are not on the map, in `data/missing.json`. 40 were checked on the aerial photo and are in the game, so it now has 601 buildings. Decisions by people are in `tools/decisions.ts`.
- Not done: the human left out `m-35,151` and `m45,129`. 62 roofs under 30 square metres are only on the list.
- Next step: correct the roads with the aerial photo before B2.1. Some are drawn a few metres off, so 8 added buildings touch the edge of a road. The closest is `m28,113`, 0.69 m from the centre line of Rua Franscisco Pepino Tomás do Coito. A car could already not reach about 186 m of road, mostly there and around Beco do Forno, and `w154734631` is not joined to the others.

### 2027-01-01, A2.2
- Done: `npm run buildings` gives every outline a measured height and a simple roof, and cuts it where the roof changes: 283 outlines become 538 buildings. The cuts are not property borders. Parts are called `<outline>/1`, `/2` and so on.
- Not done: 8 outlines without a building are left out, as the human agreed. The list is `NO_BUILDING` in `tools/convert-buildings.ts`. `b-193,68` is newer than the LiDAR, so its height is only a usual one.
- Next step: A2.3, the buildings that are on the photo and not on the map. Before B2.1, use the aerial photo to correct the roads: a car could not reach about 186 m of them, mostly around Beco do Forno, and `w154734631` is not joined to the others.

### 2027-01-01, A2.1
- Done: `npm run terrain` writes one ground height every 2 m. Ground, roads, buildings and feet all follow it. The DGT credit is on screen.
- Not done: buildings are still 4 m high, now from the highest ground around them. Past the 500 m area the ground is invented.
- Next step: A2.2, with the MDS files. 27 outlines have a median height under 1.5 m: compare them with the aerial photo and ask the human before removing any.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- The helper needs to know:

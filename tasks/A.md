# Tasks for Mestre (Account A, coordinator)

Only Account A edits this file. The letter in an ID says the area, not who does it: A = world, B = play. Status: `todo`, `doing`, `done`, `blocked`. Set `done` inside the pull request: merged means done.
Details of each task: `docs/en/02_PLAN.md`.

| ID | Task | Needs | Model | Status |
|---|---|---|---|---|
| A0.1 | Repo skeleton, scripts, CI | - | Sonnet | done |
| A0.2 | World contract and mock world | A0.1 | Opus | done |
| A1.1 | Streets and buildings converter | G0, H1 | Sonnet | todo |
| A1.2 | Roads and plain buildings | A1.1 | Sonnet | todo |
| A1.3 | Collision shapes | A1.2 | Sonnet | todo |
| A2.1 | Real terrain from LiDAR | G1, H2 | Opus | todo |
| A2.2 | Building heights and roofs | A2.1 | Sonnet | todo |
| A2.3 | Missing buildings report | A2.2 | Sonnet | todo |
| A3.1 | Facade materials | G2, H3 | Sonnet | todo |
| A3.2 | Roof tiles, calçada, walls | A3.1 | Sonnet | todo |
| A3.3 | Trees and vines | G2 | Sonnet | todo |
| A4.1 | First landmark, end to end | G3, H4 | Opus | todo |
| A4.2 | Remaining landmarks | A4.1 | Sonnet | todo |
| A5.1 | Compress models and textures | G4 | Sonnet | todo |
| B0.1 | Review the world contract | A0.2 pull request open | Opus | done |
| B1.1 | Walking character on the mock world | G0 | Sonnet | done |
| B1.2 | Third-person camera | B1.1 | Sonnet | todo |
| B1.3 | Touch controls | B1.1 | Sonnet | todo |
| B2.1 | Car | G1 | Opus | todo |
| B2.2 | Minimap | G1 | Sonnet | todo |
| B2.3 | Performance meter | G1 | Sonnet | todo |
| B3.1 | Sun, sky, day and night | G2 | Sonnet | todo |
| B3.2 | Sound | G2 | Sonnet | todo |
| B3.3 | Quality settings | B2.3, B3.1 | Sonnet | todo |
| B4.1 | Mission system | G3 | Opus | todo |
| B4.2 | Four missions | B4.1 | Sonnet | todo |
| B4.3 | People and traffic | G3 | Sonnet | todo |
| B5.1 | Phone and browser tests | A5.1 | Sonnet | todo |
| B5.2 | Credits and privacy check | B5.1 | Opus | todo |

## Handoff (newest first, keep the last 3)

### 2027-01-01, B1.1
- Done: walking and running with the keyboard, collisions with building outlines, a stand-in figure.
- Not done: the camera in `src/main.ts` is temporary and can go through walls (B1.2). The figure is made of basic shapes.
- Next step: B1.2 or B1.3. Touch controls only need to produce a `WalkIntent`.

### 2027-01-01, A0.2 and B0.1
- Done: contract, origin and mock world. The review asked for clearer promises on loading, junctions, altitude, colliders and landmarks; all are in the contract.
- Not done, left for later `[CONTRACT]` pull requests: in A1.1 decide how to mark footpaths, steps and one-way streets (needed by B4.3); in B3.1 the world sets shadow flags on its own meshes; in B3.3 add a way to ask the world for lower quality.
- Next step: B1.1 on the mock world, or A1.1 once H1 is done.

### 2027-01-01, A0.1
- Done: Vite, TypeScript, three.js, Vitest, `npm run check`, CI on every pull request. Placeholder scene in `src/scene.ts`.
- Not done: CI is not yet a required check on `main`. The human has to approve that.
- Next step: A0.2. The human confirms the village centre first.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- The helper needs to know:

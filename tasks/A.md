# Account A: World

Only Account A edits this file. Status: `todo`, `doing`, `done`, `blocked`. Set `done` inside the pull request: merged means done.
Details of each task: `docs/en/02_PLAN.md`.

| ID | Task | Needs | Model | Status |
|---|---|---|---|---|
| A0.1 | Repo skeleton, scripts, CI | - | Sonnet | done |
| A0.2 | World contract and mock world | A0.1 | Opus | todo |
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

## Handoff (newest first, keep the last 3)

### 2027-01-01, A0.1
- Done: Vite, TypeScript, three.js, Vitest, `npm run check`, CI on every pull request. Placeholder scene in `src/scene.ts`.
- Not done: CI is not yet a required check on `main`. The human has to approve that.
- Next step: A0.2. The human confirms the village centre first.

### YYYY-MM-DD, task ID
- Done:
- Not done:
- Next step:
- Account B needs to know:

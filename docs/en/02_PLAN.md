# 02. Phased plan

**IDs:** A = world, B = play, H = you, the human. The letter is the area, not the account: the coordinator does both, and hands small closed pieces to the helper through `tasks/B.md`.
**Serial** = one at a time. **Parallel** = the world and play tasks do not wait for each other, so they can be done in any order.

| Phase | Result | World and play | Ends with |
|---|---|---|---|
| 0. Foundation | Empty game, contract, mock world | Serial | G0 |
| 1. Grey village | Walk among plain blocks | Parallel | G1 |
| 2. Real terrain and car | Drive on real slopes | Parallel | G2 |
| 3. Village look | Recognisable streets and light | Parallel | G3 |
| 4. Landmarks and life | Church, missions, people | Parallel | G4 |
| 5. Publish | Public link | Serial | G5 |

## Your tasks (H)
| ID | Task | Needed for |
|---|---|---|
| H1 | Export the village centre from openstreetmap.org, save as `data/raw/alcanhoes.osm`. Download the Microsoft building footprints for Portugal, into `data/raw/`: open https://minedbuildings.z5.web.core.windows.net/global-buildings/dataset-links.csv and take the link in the Portugal row with QuadKey `033110033` (24 MB) | A1.1 |
| H2 | Register at cdd.dgterritorio.gov.pt and download into `data/raw/`: `MDT-50cm-154259-06-2024`, `MDT-50cm-154260-06-2024`, `MDS-50cm-154259-06-2024`, `MDS-50cm-154260-06-2024`, and the aerial photo `ORTOS-2025-cog-25cm-353-1` | A2.1 |
| H3 | Photograph 20 to 30 ordinary facades, doors, walls and pavements. Originals go in `data/private/`; copies without GPS, faces or number plates go in `data/reference/` | A3.1 |
| H4 | List the landmarks and photograph each from every side, on an overcast day. Same two folders as H3 | A4.1 |
| H5 | Merge pull requests and play the game at every gate | G0 to G5 |

`data/raw/` is not in the repo. A cloud thread cannot see your computer, so run those tasks locally.

## Phase 0: Foundation (serial)
| ID | Task | Done when |
|---|---|---|
| A0.1 | Vite, TypeScript, three.js, test runner, `npm run check`, CI that runs it on every pull request | `npm run check` passes in CI |
| A0.2 | `src/contracts/`, the origin, and a mock world with a slope, two roads and ten boxes | Mock world is visible in the browser |
| B0.1 | Review the open A0.2 pull request, before it is merged, with the `reviewer` agent: is everything walking, driving, minimap and missions need in it? | Comments resolved |

**G0:** contract merged. From here on, changes to it need a `[CONTRACT]` pull request.

## Phase 1: Grey village (parallel)
| ID | Task | Done when |
|---|---|---|
| A1.1 | `tools/` script: OpenStreetMap streets and Microsoft building outlines to a small game file | Tests cover conversion and bad input, and every source outline inside the chosen area is in the output |
| A1.2 | Roads and plain building blocks | Street layout matches the map |
| A1.3 | Collision shapes | An automated test moves a point at a building and it stops at the wall |
| B1.1 | Character that walks and runs on the mock world | Follows slopes, stops at walls |
| B1.2 | Camera that follows and avoids walls | Never shows the inside of a wall |
| B1.3 | Touch controls | Playable with two thumbs |

**G1 (serial):** the real world replaces the mock one in a `[CONTRACT]` pull request, then movement is fixed. The player cannot enter a building. *You can walk to your own house.*

## Phase 2: Real terrain and car (parallel)
| ID | Task | Done when |
|---|---|---|
| A2.1 | Terrain from the LiDAR ground model | Heights within 0.5 m at 10 test points |
| A2.2 | Building heights from surface minus ground, simple roofs | No floating or buried houses |
| A2.3 | Compare map outlines with LiDAR and list missing buildings | List handed to you |
| A2.4 | Correct the streets with the LiDAR and the aerial photo | No building on a street, and a car fits on all except real alleys |
| B2.1 | One car: enter, drive, brake, leave | Drives up the slope of the mock world |
| B2.2 | Minimap with north and landmarks | Position is correct |
| B2.3 | On-screen meter: frames, draw calls, triangles | Works on a phone |

**G2 (serial):** the car drives up the steepest real street, and performance targets are met on your phone.

## Phase 3: Village look (parallel)
| ID | Task | Done when |
|---|---|---|
| A3.1 | House generator: white walls, coloured trim, doors, windows | No two neighbours look identical |
| A3.2 | Terracotta roofs, calçada, garden walls | Matches your photos |
| A3.3 | Olive trees and vines, drawn as instances | Targets still met |
| B3.1 | Sun, shadows, sky, day and night | Sunset looks right from the main square |
| B3.2 | Steps, car, birds, bells | Mute button works |
| B3.3 | Low, medium and high quality, chosen automatically | Old phone starts on low |

**G3 (serial):** show it to a neighbour without naming the place. They recognise it.

## Phase 4: Landmarks and life (parallel)
| ID | Task | Done when |
|---|---|---|
| A4.1 | One landmark from photos to game, and the recipe written down | 2 MB or less, looks right at 5 m |
| A4.2 | The others, with that recipe, one pull request each | Every landmark on your list |
| B4.1 | Mission system driven by a data file | New mission needs no new code |
| B4.2 | Bread delivery, old photo hunt, history tour, tractor time trial | Each can be finished |
| B4.3 | A few people walking and cars driving | Nobody walks through walls |

History and names in missions come from you or a cited source. Never invented.

**G4 (serial):** you play for 20 minutes and list problems. Fix only those.

## Phase 5: Publish (serial)
| ID | Task | Done when |
|---|---|---|
| A5.1 | Compress models and textures, load far parts later | First download 15 MB or less |
| B5.1 | Test on two phones and three browsers | No blocking problem |
| B5.2 | Check credits, licences, faces, number plates | Every item in `04_SAFEGUARDS.md` ticked |

**G5:** you approve and publish.

## Where subagents help
| Situation | Use |
|---|---|
| Find something in many files | `Explore`, one |
| Two pieces with separate files (B2.2 and B2.3) | `builder`, two in parallel |
| Landmarks after the first (A4.2) | `builder`, two in parallel at most |
| Before any pull request | `tester`, one |
| Contract or gate pull request | `reviewer`, one |
| Everything else | None. The main session does it |

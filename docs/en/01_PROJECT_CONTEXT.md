# 01. Project context

## Goal
A realistic, interactive 3D version of Alcanhões that opens from a link, on a computer or a phone. The player walks and drives in third person, explores and does peaceful missions.

**Success:** a neighbour recognises the village without being told, and it runs smoothly on a mid-range phone.

## Scope
- First version: about 500 × 500 m of the village centre. Extend only after Phase 5.
- Walking and driving. The car stays simple.
- 10 to 15 landmarks modelled by hand. All other houses are generated.
- Not in scope: multiplayer, user accounts, interiors, violence, weapons, crime.

## Data
| Data | Source | Used for |
|---|---|---|
| Streets | OpenStreetMap export | Layout |
| Building outlines | Microsoft Global ML Building Footprints, tile `033110033` (CDLA Permissive 2.0) | Layout |
| Terrain (MDT) and surface (MDS), 50 cm | DGT LiDAR, cdd.dgterritorio.gov.pt (free registration) | Ground, building heights |
| Aerial photos | DGT | Ground colours |
| Photos taken by the project owner | Originals in `data/private/`, cleaned copies in `data/reference/` (neither is committed) | Facades, landmarks |

Not allowed: Google Street View images, Google 3D Tiles, models copied from games.

Checked on 2027-01-01, in 500 × 500 m around the OpenStreetMap village point: OpenStreetMap has the streets but only 5 buildings. The Microsoft data has 275 outlines. They were detected automatically and carry no heights here, so adjoining houses may be merged into one outline. Task A2.3 compares them with the LiDAR.

## Coordinates
- Source of truth: ETRS89 / PT-TM06 (EPSG:3763), the system of the DGT LiDAR.
- OpenStreetMap uses latitude and longitude (EPSG:4326). Convert on import.
- Village reference: 39.297° N, 8.660° W. OpenStreetMap puts the village point 196 m away, at 39.2958° N, 8.6583° W, next to a place of worship. The human confirms the centre before A0.2. The origin of the game is fixed in task A0.2 and then never changes.
- In the game: 1 unit = 1 metre, x = east, y = up, z = south.

## Architecture
```
tools/          Node scripts: raw data -> small game files   (A)
src/world/      terrain, roads, buildings, plants            (A)
src/contracts/  types shared by both sides                   (shared)
src/play/       character, car, camera, missions, people     (B)
src/ui/         minimap, menus, touch controls               (B)
src/main.ts     connects world and play                      (shared)
```

## The contract
It keeps the village and the game apart: the game is built on a fake world while the real one is not ready. Starting point, finalised in A0.2:

```ts
export interface World {
  heightAt(x: number, z: number): number;
  surfaceAt(x: number, z: number): "road" | "calcada" | "grass" | "dirt";
  colliders: readonly Collider[];
  spawnPoints: readonly SpawnPoint[];
  landmarks: readonly Landmark[];
  roads: readonly RoadSegment[];
  object: THREE.Object3D;
}
export type LoadWorld = (onProgress?: (done: number) => void) => Promise<World>;
```

## Performance targets
Starting targets. Change them only at a gate.

| Measure | Target |
|---|---|
| Mid-range phone | 30 frames per second or more |
| Computer | 60 frames per second |
| First download | 15 MB or less |
| Draw calls in view | 200 or less |
| Triangles in view | 500,000 or less |
| One landmark | 2 MB or less |

## Words we use
- **Gate:** a serial checkpoint. Nobody starts the next phase until it passes.
- **Mock world:** a simple fake village that follows the contract.
- **Landmark:** a building that locals recognise, modelled by hand.

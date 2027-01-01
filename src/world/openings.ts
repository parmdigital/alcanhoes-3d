import type { Point } from "../contracts/world";
import type { Building } from "./buildings";
import { roofHeight } from "./roofs";
import { createRandom, type Style } from "./styles";
import { facesStreet, type Finder, placeOn, type Wall, wallsOf } from "./walls";

/** A door, a gate or a window on a wall. Heights are altitudes. */
export interface Opening {
  readonly kind: "door" | "gate" | "window" | "balcony";
  readonly wall: Wall;
  /** From the start of the wall to the middle of the opening, in metres. */
  readonly along: number;
  readonly width: number;
  readonly bottom: number;
  readonly top: number;
  /** The lowest ground in front of it. */
  readonly ground: number;
  readonly onStreet: boolean;
}

export interface Surroundings {
  readonly finder: Finder;
  /** Is there a garden wall or a tree at this place? */
  readonly isWalled: (p: Point) => boolean;
  readonly heightAt: (x: number, z: number) => number;
}

const DOOR = { width: 1, height: 2.15, lowest: 1.8 };
const GATE = { width: 2.5, height: 2.5, lowest: 2 };
/** No garden wall or tree may be this close in front of a door, unless a street is in between. */
const DOOR_ROOM = 2.5;
const DOOR_METRES = 9;
const WINDOW_WIDTH = 0.95;
const SILL = 0.95; // above the floor
const FLOOR = 2.95; // from one floor to the next
const GATE_TO_DOOR = 2.3; // between their middles
const TO_ROOF = 0.2;
const TO_CORNER = 0.25;
/** Frames stick out to the sides of an opening. See facades.ts. */
export const FRAME = 0.14;
/** Small buildings are sheds, and very large ones are halls with few windows. */
const SHED_AREA = 28;
const HALL_AREA = 350;

/** A wall divided into equal parts, each with room for one opening in its middle. */
interface Front {
  readonly wall: Wall;
  readonly slots: readonly number[];
  readonly onStreet: boolean;
}

/** The doors and windows of a building: only where there is open air in front, and room below the roof. */
export function planOpenings(building: Building, style: Style, around: Surroundings): Opening[] {
  const random = createRandom(`${building.collider.id} openings`);
  const { footprint } = building.collider;
  const walls = wallsOf(footprint);
  const area = Math.abs(walls.reduce((sum, { start: a, end: b }) => sum + a.x * b.z - b.x * a.z, 0)) / 2;

  const fronts = walls.map((wall): Front => {
    const pitch = area > HALL_AREA ? 4.5 : style.pitch;
    const count = Math.max(1, Math.floor((wall.length - 2 * TO_CORNER) / pitch));
    const slots = Array.from({ length: count }, (_, i) => ((i + 0.5) / count) * wall.length);
    return {
      wall,
      slots,
      onStreet: slots.some((slot) => facesStreet(wall, slot, around.finder)),
    };
  });
  // Streets first, then the longest walls.
  fronts.sort((a, b) => Number(b.onStreet) - Number(a.onStreet) || b.wall.length - a.wall.length);

  const fit = (kind: Opening["kind"], front: Front, along: number, size: Size): Opening | undefined =>
    fitOpening(building, around, kind, front, along, size);

  const openings: Opening[] = [];
  const isTaken = (wall: Wall, along: number): boolean =>
    openings.some((o) => o.wall === wall && Math.abs(o.along - along) < o.width / 2 + WINDOW_WIDTH / 2 + 2 * FRAME);

  // At least one door for each house, on the best wall that has room for it.
  for (const front of fronts) {
    const first = Math.floor(random() * front.slots.length);
    const doors = front.slots.flatMap((_, i) => {
      const slot = front.slots[(first + i) % front.slots.length]!;
      return fit("door", front, slot, { ...DOOR, above: 0 }) ?? [];
    });
    if (!doors[0]) continue;
    openings.push(doors[0]);
    // On the map, a row of houses is often one building. A long front then needs more doors.
    for (const door of front.onStreet ? doors : []) {
      if (openings.every((other) => Math.abs(other.along - door.along) >= DOOR_METRES)) openings.push(door);
    }
    break;
  }
  if (area < SHED_AREA) return openings;

  const main = fronts[0];
  if (main && openings[0]?.wall === main.wall && (style.wantsGate || area > HALL_AREA)) {
    // Between two slots, so that it takes the place of two windows.
    const middles = main.slots.slice(1).map((slot, i) => (slot + main.slots[i]!) / 2);
    const gate = middles
      .filter((along) => openings.every((door) => Math.abs(along - door.along) > GATE_TO_DOOR))
      .flatMap((along) => fit("gate", main, along, { ...GATE, above: 0 }) ?? [])[0];
    if (gate) openings.push(gate);
  }

  for (const front of fronts) {
    // At the back, houses have fewer windows.
    const slots = front.slots.filter(() => front.onStreet || random() < 0.4);
    const floor = Math.max(...front.slots.map((slot) => groundIn(front.wall, slot, WINDOW_WIDTH, around).highest));
    for (const slot of slots) {
      for (let storey = 0; storey < 4; storey++) {
        const above = floor + storey * FLOOR - groundIn(front.wall, slot, WINDOW_WIDTH, around).highest;
        if (storey === 0 && isTaken(front.wall, slot)) continue;
        const size = { width: WINDOW_WIDTH, height: style.windowHeight, lowest: 0.8 };
        const balcony =
          storey > 0 && front.onStreet && style.wantsBalcony
            ? fit("balcony", front, slot, { ...size, height: 2.1, lowest: 2, above: above + 0.05 })
            : undefined;
        const window = balcony ?? fit("window", front, slot, { ...size, above: above + SILL });
        if (!window) break;
        openings.push(window);
      }
    }
  }
  return openings;
}

function isBlocked(wall: Wall, along: number, { finder, isWalled }: Surroundings): boolean {
  for (let out = 0.1; out <= DOOR_ROOM; out += 0.1) {
    const p = placeOn(wall, along, out);
    if (finder.isRoad(p)) return false;
    if (isWalled(p)) return true;
  }
  return false;
}

interface Size {
  readonly width: number;
  readonly height: number;
  /** It may be made this low to fit under the roof. */
  readonly lowest: number;
  /** From the ground to its bottom. */
  readonly above: number;
}

function fitOpening(
  building: Building,
  around: Surroundings,
  kind: Opening["kind"],
  { wall, onStreet }: Front,
  along: number,
  size: Size,
): Opening | undefined {
  const half = size.width / 2 + FRAME;
  if (along - half < TO_CORNER - FRAME || along + half > wall.length - TO_CORNER + FRAME) return;
  const edges = [along - half, along, along + half];
  // Open air, also a step away: a window onto the wall of a neighbour makes no sense.
  if (edges.some((edge) => [0.1, 0.4, 0.8].some((out) => around.finder.isBuilt(placeOn(wall, edge, out))))) return;
  const isDoor = kind === "door" || kind === "gate";
  if (isDoor && edges.some((place) => isBlocked(wall, place, around))) return;

  const roof = Math.min(...edges.map((edge) => roofHeight(building.roof, placeOn(wall, edge))));
  const ground = groundIn(wall, along, size.width, around);
  const bottom = ground.highest + size.above;
  const top = Math.min(bottom + size.height, roof - TO_ROOF - FRAME);
  if (top - bottom < size.lowest) return;
  return { kind, wall, along, width: size.width, bottom, top, ground: ground.lowest, onStreet };
}

/** The lowest and the highest ground in front of an opening. */
function groundIn(
  wall: Wall,
  along: number,
  width: number,
  { heightAt }: Surroundings,
): { lowest: number; highest: number } {
  const heights = [-0.5, -0.25, 0, 0.25, 0.5].map((part) => {
    const p = placeOn(wall, along + part * width);
    return heightAt(p.x, p.z);
  });
  return { lowest: Math.min(...heights), highest: Math.max(...heights) };
}

import type { Point, World } from "../contracts/world";
import { createStreetNames } from "../play/street-name";
import { drawMinimap, type Mark } from "./minimap-draw";

const WIDTH = 120; // CSS pixels
const WIDTH_METRES = 150;
const MS_BETWEEN_DRAWINGS = 100;
// Above 2 costs speed and is hard to see, as in main.ts.
const MAX_PIXEL_RATIO = 2;
// Far landmarks stay this far from the middle, so that their whole icon is inside the circle.
const LANDMARK_METRES = 0.45 * WIDTH_METRES;
// Marks are larger.
const MARK_METRES = 0.43 * WIDTH_METRES;
/** This close to a landmark, its name is shown instead of that of the street. */
const NAME_METRES = 12;

export type MinimapPlayer = Point & { readonly heading: number };

export interface MinimapView {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** Call once per frame, with the time that `setAnimationLoop` gives. Far marks stay on the edge. */
  update(timeMs: number, player: MinimapPlayer, marks?: readonly Mark[]): void;
}

/** A round map with north up, and the name of the street or the landmark below it. */
export function createMinimap(
  parent: HTMLElement,
  { roads, landmarks }: Pick<World, "roads" | "landmarks">,
): MinimapView {
  const element = document.createElement("div");
  const canvas = document.createElement("canvas");
  const north = document.createElement("span");
  const street = document.createElement("div");
  setLook(element, canvas, north, street);
  canvas.width = canvas.height = 0; // the first update gives it its size
  north.textContent = "N";
  element.append(canvas, north, street);
  parent.append(element);

  const context = canvas.getContext("2d");
  const names = createStreetNames(roads);
  let shownName = "";
  let drawn: { timeMs: number; player: MinimapPlayer; marks: readonly Mark[] } | undefined;

  return {
    element,
    update(timeMs, player, marks = []) {
      const pixels = Math.round(WIDTH * Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
      if (canvas.width !== pixels) {
        // This also erases the canvas, so draw again at once.
        canvas.width = canvas.height = pixels;
      } else if (drawn) {
        if (timeMs - drawn.timeMs < MS_BETWEEN_DRAWINGS) return;
        if (isSame(player, drawn.player) && areSame(marks, drawn.marks)) return;
      }
      const { x, z, heading } = player;
      drawn = { timeMs, player: { x, z, heading }, marks: marks.map((mark) => ({ ...mark })) };

      if (context) {
        drawMinimap(context, {
          widthPixels: pixels,
          widthMetres: WIDTH_METRES,
          roads,
          landmarks: landmarks.map((landmark) => insideCircle(landmark, player, LANDMARK_METRES)),
          marks: marks.map((mark) => insideCircle(mark, player, MARK_METRES)),
          player,
        });
      }
      const landmark = landmarks.find((place) => Math.hypot(place.x - x, place.z - z) < NAME_METRES);
      const streetName = names.at(player); // always, because it remembers the street
      const name = landmark?.name ?? streetName ?? "";
      if (name !== shownName) street.textContent = shownName = name;
    },
  };
}

function isSame(a: MinimapPlayer, b: MinimapPlayer): boolean {
  return a.x === b.x && a.z === b.z && a.heading === b.heading;
}

function areSame(a: readonly Mark[], b: readonly Mark[]): boolean {
  const isLike = (mark: Mark, other?: Mark): boolean =>
    mark.kind === other?.kind && mark.x === other.x && mark.z === other.z;
  return a.length === b.length && a.every((mark, i) => isLike(mark, b[i]));
}

/** `drawMinimap` keeps far places inside a square. In the corners, the circle would hide them. */
function insideCircle<T extends Point>(place: T, player: Point, radius: number): T {
  const east = place.x - player.x;
  const south = place.z - player.z;
  const metres = Math.hypot(east, south);
  if (metres <= radius) return place;
  const share = radius / metres;
  return { ...place, x: player.x + east * share, z: player.z + south * share };
}

function setLook(
  element: HTMLElement,
  canvas: HTMLElement,
  north: HTMLElement,
  street: HTMLElement,
): void {
  Object.assign(element.style, {
    width: `${WIDTH}px`,
    paddingTop: "8px", // room for the N, which sticks out of the circle
    font: "600 13px/16px system-ui, sans-serif",
    textAlign: "center",
    pointerEvents: "none", // the player can turn the view here too
  });
  Object.assign(canvas.style, {
    display: "block",
    width: `${WIDTH}px`,
    height: `${WIDTH}px`,
    borderRadius: "50%",
    boxShadow: "0 0 0 2px #fff, 0 1px 6px 2px rgb(0 0 0 / 40%)",
  });
  Object.assign(north.style, {
    display: "block",
    width: "16px",
    margin: `-${WIDTH + 8}px auto ${WIDTH - 8}px`, // over the top edge of the circle
    borderRadius: "50%",
    color: "#222",
    background: "#fff",
    fontSize: "11px",
  });
  Object.assign(street.style, {
    height: "48px", // the longest names need three lines. Fixed, so that nothing else moves
    marginTop: "6px",
    color: "#fff",
    textShadow: "0 0 2px #000, 0 0 3px #000, 0 1px 4px #000",
  });
}

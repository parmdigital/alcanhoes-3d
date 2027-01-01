import type { Landmark, Point, World } from "../contracts/world";
import { createStreetNames } from "../play/street-name";
import { drawMinimap } from "./minimap-draw";

const WIDTH = 120; // CSS pixels
const WIDTH_METRES = 150;
const MS_BETWEEN_DRAWINGS = 100;
// Above 2 costs speed and is hard to see, as in main.ts.
const MAX_PIXEL_RATIO = 2;
// Far landmarks stay this far from the middle, so that their whole icon is inside the circle.
const LANDMARK_METRES = 0.45 * WIDTH_METRES;

export type MinimapPlayer = Point & { readonly heading: number };

export interface MinimapView {
  /** Has no position of its own on the page. */
  readonly element: HTMLElement;
  /** Call once per frame, with the time that `setAnimationLoop` gives. */
  update(timeMs: number, player: MinimapPlayer): void;
}

/** A round map with north up, and the name of the street below it. */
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
  let drawn: { timeMs: number; player: MinimapPlayer } | undefined;

  return {
    element,
    update(timeMs, player) {
      const pixels = Math.round(WIDTH * Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
      if (canvas.width !== pixels) {
        // This also erases the canvas, so draw again at once.
        canvas.width = canvas.height = pixels;
      } else if (drawn) {
        if (timeMs - drawn.timeMs < MS_BETWEEN_DRAWINGS) return;
        if (isSame(player, drawn.player)) return;
      }
      const { x, z, heading } = player;
      drawn = { timeMs, player: { x, z, heading } };

      if (context) {
        drawMinimap(context, {
          widthPixels: pixels,
          widthMetres: WIDTH_METRES,
          roads,
          landmarks: landmarks.map((landmark) => insideCircle(landmark, player)),
          player,
        });
      }
      const name = names.at(player) ?? "";
      if (name !== shownName) street.textContent = shownName = name;
    },
  };
}

function isSame(a: MinimapPlayer, b: MinimapPlayer): boolean {
  return a.x === b.x && a.z === b.z && a.heading === b.heading;
}

/** `drawMinimap` keeps far landmarks inside a square. In the corners, the circle would hide them. */
function insideCircle(landmark: Landmark, player: Point): Landmark {
  const east = landmark.x - player.x;
  const south = landmark.z - player.z;
  const metres = Math.hypot(east, south);
  if (metres <= LANDMARK_METRES) return landmark;
  const share = LANDMARK_METRES / metres;
  return { ...landmark, x: player.x + east * share, z: player.z + south * share };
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

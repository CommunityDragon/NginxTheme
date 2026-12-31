// The camera that shows a map as a whole: over the maps of VALORANT it flies as over League's, and in front of
// 2XKO's stages it circles as round a model. This is what both have in common for the viewer.
import type { Shot } from "../../../../lib/scene/view.ts";
import { createCamera, type Setting, type Spot } from "../../../../lib/viewer/camera.ts";
import { createFlight, type Ground } from "../flight.ts";

export interface Overview<Thing> {
  /** another map: from its start, or from this spot */
  open(thing: Thing, spot: Spot | undefined): void;
  /** moves on by so many seconds; whether it is still on its way */
  move(seconds: number): boolean;
  shot(aspect: number): Shot;
  /** where it is; undefined while it is at the start */
  spot(): Spot | undefined;
  /** back to the start */
  reset(): void;
  zoomBy(factor: number): void;
  /** false where it goes no further that way */
  turnBy(angle: number): boolean;
}

/** makes it for an element that takes the mouse, the fingers and the keys */
export type OpenOverview<Thing> = (
  element: HTMLElement,
  options: { redraw(): void; signal: AbortSignal },
) => Overview<Thing>;

export const flyOver =
  <Thing>(groundOf: (thing: Thing) => Ground): OpenOverview<Thing> =>
  (element, { redraw, signal }) => {
    const flight = createFlight(element, { redraw, onRest: () => {}, signal });
    let height = 0;
    return {
      ...flight,
      open(thing, spot) {
        const ground = groundOf(thing);
        ({ height } = ground);
        const stand = spot && { ...spot, x: spot.target[0], z: spot.target[2] };
        flight.land(ground, stand);
      },
      spot() {
        const stand = flight.stand();
        return stand && { ...stand, target: [stand.x, height, stand.z] };
      },
    };
  };

export const circleIn =
  <Thing>(settingOf: (thing: Thing) => Setting): OpenOverview<Thing> =>
  (element, { redraw, signal }) => {
    const camera = createCamera(element, redraw, signal);
    return {
      ...camera,
      open: (thing, spot) => camera.open(settingOf(thing), spot),
      move: () => false,
      zoomBy: camera.zoom,
    };
  };

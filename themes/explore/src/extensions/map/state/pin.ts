// Keeps a mark over its place on the picture of the map.
import type { Matrix } from "../../../lib/scene/matrix.ts";
import { pointOf } from "./world/labels.ts";

/** what is marked: a place of the map, or a position from the address */
export interface Mark {
  /** the place's; "" for a position */
  id: string;
  /** what it is called, "" for a position */
  name: string;
  lang?: string;
  /** in the viewer's space, in League's units */
  x: number;
  z: number;
}

export type Pin = ReturnType<typeof createPin>;

export function createPin() {
  let element: HTMLElement | undefined;
  return {
    /** the element that lies over the picture; its lower edge comes to the place */
    attach(mark: HTMLElement | null) {
      element = mark ?? undefined;
    },
    /** `height` is that of the ground */
    place(matrix: Matrix, mark: Mark | undefined, height: number) {
      const box = element?.parentElement;
      if (!element || !box) {
        return;
      }
      const size = [box.clientWidth, box.clientHeight];
      const [x, y] = (mark && pointOf(matrix, [mark.x, height, mark.z], size)) ?? [-1, -1];
      const isInside = x >= 0 && x <= size[0] && y >= 0 && y <= size[1];
      element.style.visibility = isInside ? "visible" : "hidden";
      if (isInside) {
        element.style.transform = `translate(${x}px, ${y}px)`;
      }
    },
  };
}

// The pictures that somebody gave, for as long as this tab lives and no longer: they are kept in memory alone. The
// browser's history only has their numbers.
import { signal } from "@preact/signals";
import { type Frame, WHOLE } from "./frame.ts";
import { openPicture } from "./open-picture.ts";

export interface GivenPicture {
  /** undefined while it is read, "unreadable" when it cannot be */
  canvas: HTMLCanvasElement | "unreadable" | undefined;
  frame: Frame;
}

/** a large one takes 36 MB */
const MOST_KEPT = 4;

/** what the history's entry of a page with a given picture has */
interface GivenState {
  givenPicture?: number;
}

/** the number in the entry that shows */
export const numberInHistory = () => (history.state as GivenState | null)?.givenPicture;

/** the entry's state with the number in it, or without one */
export function stateWith(id: number | undefined) {
  const { givenPicture: _before, ...others } = (history.state ?? {}) as GivenState;
  return id === undefined ? others : { ...others, givenPicture: id };
}

/** the pictures of this tab, by their number */
export function createGivenPictures() {
  const pictures = signal<ReadonlyMap<number, GivenPicture>>(new Map());
  // the numbers of a page that was loaded before are still in the history
  let last = Date.now();

  /** the oldest ones go */
  function put(id: number, picture: GivenPicture) {
    const next = new Map(pictures.peek()).set(id, picture);
    for (const old of [...next.keys()].slice(0, -MOST_KEPT)) {
      next.delete(old);
    }
    pictures.value = next;
  }

  /** takes it in, and says its number; `read` runs once it can be shown */
  function add(file: Blob, read: () => void) {
    last += 1;
    const id = last;
    put(id, { canvas: undefined, frame: WHOLE });
    openPicture(file)
      .catch(() => "unreadable" as const)
      .then((canvas) => {
        if (pictures.peek().has(id)) {
          put(id, { canvas, frame: WHOLE });
          read();
        }
      });
    return id;
  }

  function setFrame(id: number, frame: Frame) {
    const picture = pictures.peek().get(id);
    if (picture) {
      put(id, { ...picture, frame });
    }
  }

  /** undefined when it is not kept any more */
  const get = (id: number) => pictures.value.get(id);
  return { add, get, setFrame };
}

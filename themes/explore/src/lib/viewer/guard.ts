// Keeps a map or a model that was too much for a device from being too much again. A phone has one memory for
// everything, and its browser closes a page that asks for too much of it, without a word. When a page was closed with
// one of them on it, that comes back lighter instead of closing the page again.
import { isInSight } from "./frames.ts";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
type Guard = ReturnType<typeof createGuard>;

interface Options {
  /** what the notes of this viewer in the tab begin with */
  name: string;
  /** how many weights it has, from the heaviest to the lightest */
  levels: number;
  /** the first one that this device may have */
  first: number;
}

/** remembers over a crash what was on the stage; `store` is undefined where a page may keep nothing */
export function createGuard(store: Store | undefined, { name, levels, first }: Options) {
  /** the weight of what is on the stage; not there while the page is out of sight */
  const onStage = `${name}-on-stage`;
  /** the weight that this tab begins with, once one was too much */
  const begins = `${name}-weight`;
  const read = (key: string) => Number(store?.getItem(key) ?? -1);
  let level = Math.max(first, read(begins));
  let isTooMuch = false;

  /** the weight there is was too much */
  function lighten() {
    isTooMuch = level === levels - 1;
    level = Math.min(level + 1, levels - 1);
    store?.setItem(begins, String(level));
  }

  /** the page is left, or out of sight, where it may be closed for other reasons */
  const rest = () => store?.removeItem(onStage);

  const crashed = read(onStage);
  if (crashed >= 0) {
    level = Math.max(level, crashed);
    lighten();
    rest();
  }

  return {
    /** even the lightest was too much: only the visitor should try that again */
    isTooMuch: () => isTooMuch,
    /** which weight it is, 0 for the heaviest */
    level: () => level,
    /** something is on the stage, and in sight */
    begin: () => store?.setItem(onStage, String(level)),
    rest,
    lighten,
  };
}

interface Stage {
  keeper: Pick<Guard, "begin" | "rest" | "lighten">;
  /** whether something is on it, or on its way */
  isOpen(): boolean;
  /** the graphics card is back, and has nothing on it */
  onRestored(): void;
  /** the stage is gone */
  signal: AbortSignal;
}

/** tells the keeper when what is on the stage comes into sight and goes out of it, and when the card gives up */
export function watchStage(
  canvas: HTMLCanvasElement,
  { keeper, isOpen, onRestored, signal }: Stage,
) {
  const onLost = (e: Event) => {
    e.preventDefault();
    // a phone may take the graphics card away from a page in the background; from one in sight, it was too much
    if (isInSight()) {
      keeper.lighten();
    }
  };
  canvas.addEventListener("webglcontextlost", onLost, { signal });
  canvas.addEventListener("webglcontextrestored", onRestored, { signal });

  const onSight = () => (document.hidden || !isOpen() ? keeper.rest() : keeper.begin());
  document.addEventListener("visibilitychange", onSight, { signal });
  window.addEventListener("pagehide", keeper.rest, { signal });
  window.addEventListener("pageshow", onSight, { signal });
  signal.addEventListener("abort", keeper.rest);
}

/** what this tab remembers; a browser may forbid it */
export function tabStore(): Store | undefined {
  try {
    return window.CD.isEmbedded ? frameStore(sessionStorage) : sessionStorage;
  } catch {
    return undefined;
  }
}

/** Several frames on one page share what the tab remembers, and one must not take the note of another for that of a
 *  crash. Each has a place on the page, which is the same when the page is loaded again */
function frameStore(store: Store): Store {
  const { parent: page } = window;
  const place = Array.from({ length: page.length }, (_, i) => page[i]).indexOf(window);
  const nameOf = (key: string) => `${key} ${place} ${location.pathname}${location.search}`;
  return {
    getItem: (key) => store.getItem(nameOf(key)),
    setItem: (key, value) => store.setItem(nameOf(key), value),
    removeItem: (key) => store.removeItem(nameOf(key)),
  };
}

// How much of a map a device gets. A phone has one memory for everything, and its browser closes a page that asks
// for too much of it, without a word. So a phone gets smaller pictures than a computer; and when a page was
// closed with a map on it, the map comes back lighter instead of closing the page again.

export interface Weight {
  /** so many bytes of the card the pictures of a map may take: all get smaller by halves until they fit */
  pictureRoom: number;
  /** edges are drawn smooth, for which the card keeps the picture four times */
  isSmooth: boolean;
  /** the quality to begin with (viewer.ts) */
  quality: number;
}

const MEGABYTE = 1 << 20;

/** for a computer, for a phone, and for one where that is too much */
export const WEIGHTS: Weight[] = [
  { pictureRoom: 1024 * MEGABYTE, isSmooth: true, quality: 0 },
  { pictureRoom: 72 * MEGABYTE, isSmooth: true, quality: 2 },
  { pictureRoom: 24 * MEGABYTE, isSmooth: false, quality: 4 },
];

/** the weight of the map that is on the stage; not there while the page is out of sight */
const ON_STAGE = "map-on-stage";
/** the weight that this tab begins with, once one was too much */
const FIRST = "map-weight";

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** remembers over a crash what was on the stage; `store` is undefined where a page may keep nothing */
export function createKeeper(store: Store | undefined, isPhone: boolean) {
  const read = (key: string) => Number(store?.getItem(key) ?? -1);
  let level = Math.max(isPhone ? 1 : 0, read(FIRST));
  let isTooMuch = false;

  /** the weight there is was too much */
  function lighten() {
    isTooMuch = level === WEIGHTS.length - 1;
    level = Math.min(level + 1, WEIGHTS.length - 1);
    store?.setItem(FIRST, String(level));
  }

  /** the page is left, or out of sight, where it may be closed for other reasons */
  const rest = () => store?.removeItem(ON_STAGE);

  const crashed = read(ON_STAGE);
  if (crashed >= 0) {
    level = Math.max(level, crashed);
    lighten();
    rest();
  }

  return {
    /** even the lightest was too much: only the visitor should try that again */
    isTooMuch: () => isTooMuch,
    weight: () => WEIGHTS[level],
    /** a map is on the stage, and in sight */
    begin: () => store?.setItem(ON_STAGE, String(level)),
    rest,
    lighten,
  };
}

/** what this tab remembers; a browser may forbid it */
export function tabStore(): Store | undefined {
  try {
    return sessionStorage;
  } catch {
    return undefined;
  }
}

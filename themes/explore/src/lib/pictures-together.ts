// The pictures of a long table. Each one that arrives makes the browser paint the whole table again, which a phone
// feels while it scrolls. So they come in groups: those of all rows that are near the window (lib/near-rows.ts) are
// loaded, and show at the same moment.
import type { RefObject } from "preact";
import { useEffect, useState } from "preact/hooks";

/** a slow one does not hold up the others for longer */
const MOST_WAIT_MS = 1000;

interface Waiting {
  url: string;
  show: () => void;
}

/** the boxes that have no picture yet */
const waiting = new Map<Element, Waiting>();
/** those that were loaded before are there at once, as after a step back */
const loaded = new Set<string>();

export function showNearPictures() {
  const near = [...waiting].filter(([box]) => box.closest("[data-near]"));
  for (const [box] of near) {
    waiting.delete(box);
  }
  if (near.length > 0) {
    showTogether(near.map(([, one]) => one));
  }
}

async function showTogether(group: Waiting[]) {
  const slow = new Promise((resolve) => setTimeout(resolve, MOST_WAIT_MS));
  await Promise.race([Promise.allSettled(group.map(({ url }) => load(url))), slow]);
  for (const { show } of group) {
    show();
  }
}

async function load(url: string) {
  const image = new Image();
  image.src = url;
  await image.decode();
  loaded.add(url);
}

/** the address of the picture once it is loaded, which starts when its row comes near the window */
export function usePictureNear(box: RefObject<HTMLElement>, url = "") {
  const [shown, setShown] = useState(loaded.has(url) ? url : "");
  useEffect(() => {
    const element = box.current;
    if (!element || !url || url === shown) {
      return;
    }
    waiting.set(element, { url, show: () => setShown(url) });
    return () => {
      waiting.delete(element);
    };
  }, [url]);
  return url && shown;
}

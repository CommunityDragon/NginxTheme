// What stands on a map and what plays over it: fetches either once a visitor wants it, and draws it with the card
// that the map is drawn with, whichever way that is done (way.ts).
import type { Downloads } from "../../../lib/scene/downloads.ts";
import { MIRROR, multiply } from "../../../lib/scene/matrix.ts";
import { sightOf } from "../../../lib/scene/sight.ts";
import type { View } from "../../../lib/scene/view.ts";
import { createCrowd } from "./crowd.ts";
import type { EffectStage } from "./effects.ts";
import { loadFigures } from "./figures.ts";
import type { Things } from "./files.ts";
import type { Group } from "./group.ts";
import { type Layers, whoStands } from "./layers.ts";

/** what the visitor wants to see */
export interface Wanted {
  layers: Layers;
  hasFigures: boolean;
  hasEffects: boolean;
}

/** a moment of the map */
export interface Moment {
  view: View;
  /** the map's clock */
  seconds: number;
  /** the number the masks of an arena are compared with (arena.ts) */
  written: number;
}

export type Extras = ReturnType<typeof createExtras>;

/** the map that is open: how to fetch more of it, and what is on it, once somebody wanted that */
interface Open {
  downloads: Downloads;
  load(): Promise<Things>;
  loading?: Promise<void>;
  things?: Things;
}

/** `wanted` says what the visitor wants to see now, and `onNews` runs when something of it arrived */
export function createExtras(root: string, wanted: () => Wanted, onNews: () => void) {
  let open: Open | undefined;
  let gl: WebGL2RenderingContext | undefined;
  let crowd: ReturnType<typeof createCrowd> | undefined;
  let groups: Group[] = [];
  /** settles when the figures are there, once somebody wanted them */
  let gathered: Promise<void> | undefined;
  let stage: EffectStage | undefined;
  let hasAskedStage = false;
  /** something is there that the last picture did not have */
  let hasNews = false;

  const stands = () =>
    open?.things ? whoStands(open.things.rules, wanted().layers) : () => false as boolean;

  function fetchFigures(things: Things, downloads: Downloads) {
    gathered = loadFigures(
      root,
      things.placements,
      (placement) => stands()(placement),
      downloads,
      (group) => {
        groups.push(group);
        crowd?.add(group);
        onChange();
      },
    ).catch((error) => {
      if (!downloads.signal.aborted) {
        console.error(error);
      }
    });
  }

  /** makes the effects ready: they fetch what they are made of when they come into view */
  function fetchEffects({ effects }: Things, downloads: Downloads) {
    hasAskedStage = true;
    if (effects.placed.length === 0) {
      return;
    }
    import("./effects.ts").then(({ createEffectStage }) => {
      if (downloads.signal.aborted) {
        return;
      }
      stage = createEffectStage(`${root}game/`, effects, downloads, onChange);
      if (gl) {
        stage.attach(gl);
      }
      onChange();
    }, console.error);
  }

  function onChange() {
    hasNews = true;
    onNews();
  }

  /** fetches what the visitor wants and does not have yet. What is on a map is a long list, which nobody loads for
   *  nothing */
  function fetchWanted() {
    const { hasFigures, hasEffects } = wanted();
    if (!open || !(hasFigures || hasEffects)) {
      return;
    }
    const { things, downloads } = open;
    if (!things) {
      listThings(open);
      return;
    }
    if (hasFigures && !gathered) {
      fetchFigures(things, downloads);
    }
    if (hasEffects && !hasAskedStage) {
      fetchEffects(things, downloads);
    }
  }

  function listThings(one: Open) {
    one.loading ??= one.load().then(
      (things) => {
        one.things = things;
        if (one === open) {
          fetchWanted();
        }
      },
      (error) => {
        if (!one.downloads.signal.aborted) {
          console.error(error);
        }
      },
    );
  }

  function clear() {
    open = undefined;
    groups = [];
    gathered = undefined;
    stage = undefined;
    hasAskedStage = false;
    crowd?.clear();
  }

  return {
    /** a map is there, and `load` fetches the list of what is on it */
    open(downloads: Downloads, load: () => Promise<Things>) {
      clear();
      open = { downloads, load };
      fetchWanted();
    },
    /** the visitor wants more or less than before */
    refresh() {
      hasNews = true;
      fetchWanted();
    },
    clear,
    /** draws with this card from now on, which has nothing yet */
    attach(card: WebGL2RenderingContext) {
      gl = card;
      crowd = createCrowd(card);
      groups.forEach(crowd.add);
      stage?.attach(card);
    },
    drawFigures({ view, seconds }: Moment) {
      if (crowd && wanted().hasFigures) {
        crowd.draw(view, seenIn(view), { stands: stands(), seconds });
      }
    },
    drawEffects({ view, seconds, written }: Moment) {
      if (stage && wanted().hasEffects) {
        stage.draw({ view, isSeen: seenIn(view), stands: stands(), seconds, written });
      }
    },
    /** whether any of it moves by itself */
    isLively: () =>
      (wanted().hasFigures && crowd?.isMoving() === true) ||
      (wanted().hasEffects && stage?.isLively() === true),
    /** Whether the next picture shows something else than the last one, although the camera has not moved. Asked
     *  once for every picture */
    isChanged() {
      const isIt = hasNews || this.isLively() || this.isWaiting();
      hasNews = false;
      return isIt;
    },
    /** whether some effects in view are not ready yet */
    isWaiting: () => wanted().hasEffects && stage?.isWaiting() === true,
    /** plays fewer effects; false when that is no help any more */
    ease: () => wanted().hasEffects && stage?.ease() === true,
    /** the figures that show now, once they are there */
    async standing() {
      await open?.loading;
      await gathered;
      const isThere = stands();
      return wanted().hasFigures
        ? groups
            .map((group) => ({ ...group, places: group.places.filter(isThere) }))
            .filter(({ places }) => places.length > 0)
        : [];
    },
  };
}

/** says what is in the picture. The game's files are in the mirrored space */
const seenIn = (view: View) => sightOf(multiply(view.viewProjection, MIRROR));

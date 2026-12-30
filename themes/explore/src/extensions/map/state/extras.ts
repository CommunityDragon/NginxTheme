// What stands on a map and what plays over it: fetches either once a visitor wants it, and draws it with the card
// that the map is drawn with, whichever way that is done (way.ts). How much of it there may be depends on the machine
// (`Allowance`): the map comes first.
import { inMesh } from "../../../lib/character/figure.ts";
import type { Downloads } from "../../../lib/scene/downloads.ts";
import { MIRROR, multiply } from "../../../lib/scene/matrix.ts";
import { sightOf } from "../../../lib/scene/sight.ts";
import type { View } from "../../../lib/scene/view.ts";
import type { Allowance } from "../../../lib/tiles/machines.ts";
import { createCrowd } from "./crowd.ts";
import type { EffectStage } from "./effects.ts";
import { loadFigures } from "./figures.ts";
import type { Things } from "./files.ts";
import type { Group } from "./group.ts";
import { type Layers, whoStands } from "./layers.ts";
import type { MapEffects } from "./placed-effects.ts";
import type { Placement } from "./placements.ts";
import { createStills, type Stills } from "./stills.ts";
import { createFinder, type Finder } from "./things.ts";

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

/** a figure far away has this many times fewer triangles */
const FAR_SHARE = 4;

export type Extras = ReturnType<typeof createExtras>;

/** fetches the list of what is on a map */
export type LoadThings = (finder: Finder, hasEffects: boolean) => Promise<Things>;

/** the map that is open: how to fetch more of it, and what is on it, once somebody wanted that */
interface Open {
  downloads: Downloads;
  finder: Finder;
  load: LoadThings;
  /** settles when the list is there, once somebody wanted that. It may come without the effects first */
  list?: { hasEffects: boolean; done: Promise<void> };
  things?: Things;
}

/** what draws them, on one card */
interface Theatre {
  gl: WebGL2RenderingContext;
  allowance: Allowance;
  crowd: ReturnType<typeof createCrowd>;
}

/** `wanted` says what the visitor wants to see now, and `onNews` runs when something of it arrived */
export function createExtras(root: string, wanted: () => Wanted, onNews: () => void) {
  const game = `${root}game/`;
  let open: Open | undefined;
  let theatre: Theatre | undefined;
  /** the figures of a machine with room for all of them, and when they are there; and those of any other */
  let groups: Group[] = [];
  let gathered: Promise<void> | undefined;
  let stills: Stills | undefined;
  let stage: EffectStage | undefined;
  let hasAskedStage = false;
  /** something is there that the last picture did not have */
  let hasNews = false;

  const stands = () =>
    open?.things ? whoStands(open.things.rules, wanted().layers) : () => false as boolean;

  function onChange() {
    hasNews = true;
    onNews();
  }

  /** fetches what the visitor wants and does not have yet. What is on a map is a long list, which nobody loads for
   *  nothing */
  function fetchWanted() {
    const { hasFigures, hasEffects } = wanted();
    if (!open || !theatre || !(hasFigures || hasEffects)) {
      return;
    }
    const { things, list } = open;
    if (!things || (hasEffects && !things.effects)) {
      if (!list || (hasEffects && !list.hasEffects)) {
        open.list = { hasEffects, done: listThings(open, hasEffects) };
      }
      return;
    }
    if (hasFigures && !gathered && !stills) {
      fetchFigures(open, things, theatre);
    }
    if (hasEffects && things.effects && !hasAskedStage) {
      fetchEffects(open, things.effects, theatre);
    }
  }

  const listThings = (one: Open, hasEffects: boolean) =>
    one.load(one.finder, hasEffects).then(
      (things) => {
        one.things = things;
        if (one === open) {
          fetchWanted();
        }
      },
      (error) => warn(one.downloads, error),
    );

  function fetchFigures({ downloads, finder }: Open, { placements }: Things, on: Theatre) {
    const { allowance, crowd } = on;
    if (allowance.moving === 0) {
      stills = createStills({ game, placements, allowance }, finder, {
        add(group) {
          crowd.add(group);
          onChange();
        },
        remove: crowd.remove,
      });
      onChange();
      return;
    }

    const isShown = (placement: Placement) => stands()(placement);
    gathered = loadFigures({ root, placements, isShown }, downloads, (group) => {
      groups.push(group);
      crowd.add(group);
      onChange();
      const { mesh } = group.figure;
      const triangles = Math.round(mesh.indices.length / 3 / FAR_SHARE);
      finder.shorten(mesh, triangles).then(
        (far) => crowd.shorten(group, inMesh(group.figure, far)),
        // it keeps its long list
        () => undefined,
      );
    }).catch((error) => warn(downloads, error));
  }

  /** makes the effects ready: they fetch what they are made of when they come into view */
  function fetchEffects({ downloads }: Open, effects: MapEffects, { gl, allowance }: Theatre) {
    hasAskedStage = true;
    if (effects.placed.length === 0) {
      return;
    }
    import("./effects.ts").then(({ createEffectStage }) => {
      if (downloads.signal.aborted) {
        return;
      }
      stage = createEffectStage(gl, {
        root: game,
        effects,
        downloads,
        allowance,
        onFile: onChange,
      });
      onChange();
    }, console.error);
  }

  function clear() {
    open = undefined;
    groups = [];
    gathered = undefined;
    stills?.stop();
    stills = undefined;
    stage = undefined;
    hasAskedStage = false;
    theatre?.crowd.clear();
  }

  return {
    /** a map is there, and `load` fetches the list of what is on it */
    open(downloads: Downloads, load: LoadThings) {
      clear();
      open = { downloads, load, finder: createFinder(downloads.signal) };
      fetchWanted();
    },
    /** the visitor wants more or less than before */
    refresh() {
      hasNews = true;
      fetchWanted();
    },
    clear,
    /** draws with this card from now on, which has nothing yet */
    attach(gl: WebGL2RenderingContext, allowance: Allowance) {
      clear();
      theatre = { gl, allowance, crowd: createCrowd(gl, allowance) };
    },
    drawFigures({ view, seconds }: Moment) {
      if (theatre && wanted().hasFigures) {
        const isSeen = seenIn(view);
        stills?.look({ view, isSeen, stands: stands() });
        theatre.crowd.draw(view, isSeen, { stands: stands(), seconds });
      }
    },
    drawEffects({ view, seconds, written }: Moment) {
      if (stage && wanted().hasEffects) {
        stage.draw({ view, isSeen: seenIn(view), stands: stands(), seconds, written });
      }
    },
    /** whether any of it moves by itself */
    isLively: () =>
      (wanted().hasFigures && theatre?.crowd.isMoving() === true) ||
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
    /** plays fewer effects, then moves fewer figures; false when that is no help any more */
    ease: () =>
      (wanted().hasEffects && stage?.ease() === true) ||
      (wanted().hasFigures && theatre?.crowd.ease() === true),
    /** the figures that show now, once they are there, for a file */
    async standing() {
      await open?.list?.done;
      const { downloads, things } = open ?? {};
      if (!downloads || !things || !wanted().hasFigures) {
        return [];
      }
      const isThere = stands();
      let all = groups;
      if (gathered) {
        await gathered;
      } else {
        // on the stage they are shorter than in a file
        all = [];
        const request = { root, placements: things.placements, isShown: isThere, hasImages: false };
        await loadFigures(request, downloads, (group) => all.push(group));
      }
      return all
        .map((group) => ({ ...group, places: group.places.filter(isThere) }))
        .filter(({ places }) => places.length > 0);
    },
  };
}

function warn({ signal }: Downloads, error: unknown) {
  if (!signal.aborted) {
    console.error(error);
  }
}

/** says what is in the picture. The game's files are in the mirrored space */
const seenIn = (view: View) => sightOf(multiply(view.viewProjection, MIRROR));

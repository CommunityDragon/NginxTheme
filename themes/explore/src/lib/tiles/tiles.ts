// A map that is drawn from tiles: what a picture of it costs depends on the machine, and never on the map.
// For each picture `choice` picks the pieces that show the most, `plan` sorts them for the card and `renderer`
// draws them; what is missing is asked for from the worker (reader.ts), and what is above it stands in for it.
// The memory is the same from the start (`shelf` for the pieces, `places` for the pictures), and `governor` says
// how much of it a picture uses. Nothing in here knows what game the map is from.
import type { Matrix } from "../scene/matrix.ts";
import type { Shot } from "../scene/view.ts";
import { createGovernor } from "../viewer/governor.ts";
import { type Budget, createChooser, pagesFor } from "./choice.ts";
import { createHeap } from "./heap.ts";
import { createHidden } from "./hidden.ts";
import type { Machine } from "./machines.ts";
import { createPlaces } from "./places.ts";
import { createPlan } from "./plan.ts";
import {
  type Picture,
  type Piece,
  RUN_NUMBERS,
  type Tail,
  type Tree,
  type Views,
  type Walkable,
} from "./protocol.ts";
import { type Reader, readTiles } from "./reader.ts";
import type { Sky, TileRenderer } from "./renderer.ts";
import { createShelf } from "./shelf.ts";
import { createSight } from "./sight.ts";
import { stacksFor } from "./stacks.ts";

/** an error of fewer pixels than this does not show */
const PIXELS = 1;
/** a stand-in may have more triangles than what it stands in for: so much more room the lists have */
const SPARE = 1.25;
/** while something moves the pieces are chosen again after so many ms, even when they would still do */
const CHOICE_LASTS = 150;
/** the worker gets a new list of what is missing after so many ms, with so many things at most */
const WISHES_LAST = 100;
const MOST_WISHES = 256;
/** what has arrived is put on the card for so many ms at once; the rest waits for the next picture */
const SETTLING = 6;
/** the camera counts as moving until it has not moved for so many ms. Until then the pictures go on: only from
 *  pictures that follow each other the governor sees how long one takes */
const STILL = 100;
/** then the picture gets sharp in so many steps, so many ms apart */
const STEPS = 3;
const STEP_LASTS = 100;
/** a picture of things that have arrived is drawn so many ms later: then there are more of them */
const ARRIVALS = 120;

/** while something moves a picture gets this share of the memory: the rest keeps what one has just seen, and what
 *  one sees next */
const MOVING = 0.4;
/** what walls hide from here matters so much less: a few steps further it may show */
const BEHIND_WALLS = 0.25;

/** a moment of the map */
export interface Scene {
  shot: Shot;
  matrix: Matrix;
  sky: Sky;
  /** the scenery far away shows */
  hasDistant: boolean;
  /** where the feet are of who walks */
  feet?: number[];
}

/** what a map needs of its page, and tells it */
interface Page {
  /** starts workers/tiles/worker.ts */
  startWorker(): Worker;
  /** the whole map stands, and only gets finer from here on */
  onStands(): void;
  onProgress(share: number): void;
  /** `isMissing` for a map that has no tiles */
  onFailed(isMissing: boolean): void;
  onWalk(walk: Walkable): void;
  /** asks for another picture */
  redraw(): void;
}

export type Tiles = ReturnType<typeof createTiles>;

export function createTiles(renderer: TileRenderer, machine: Machine, page: Page) {
  const governor = createGovernor(machine.limits, machine.start);
  let map: ReturnType<typeof createMap> | undefined;
  let stopped = new AbortController();
  /** how sharp the picture of a map that stands still is: from 0, as while it moves, up to STEPS */
  let step = 0;
  /** what the last picture showed, and when it was drawn and when the camera moved last */
  let lastMatrix: Matrix | undefined;
  let lastPicture = 0;
  let lastMove = 0;
  let wasMoving = false;
  let timer = 0;

  /** draws again in a while, unless that is already going to happen */
  function redrawIn(ms: number, then?: () => void) {
    if (timer === 0) {
      timer = window.setTimeout(() => {
        timer = 0;
        then?.();
        page.redraw();
      }, ms);
    }
  }

  function stopWaiting() {
    clearTimeout(timer);
    timer = 0;
  }

  function sharpen() {
    step += 1;
  }

  /** what the picture gets now */
  function effortNow() {
    const effort = governor.effort();
    if (step === 0) {
      return effort;
    }
    const share = (step - 1) / (STEPS - 1);
    return {
      density: machine.limits.most.density,
      triangles: Math.round(
        effort.triangles * Math.max(1, machine.atRest / effort.triangles) ** share,
      ),
    };
  }

  /** Whether the camera has moved since the last picture, and whether it is still on its way. Tells the governor
   *  how long the last picture took, if it is */
  function watch(matrix: Matrix) {
    const now = performance.now();
    const hasMoved = !lastMatrix?.every((value, i) => value === matrix[i]);
    if (hasMoved) {
      lastMove = now;
      lastMatrix = matrix;
    }
    if (wasMoving) {
      governor.watch(now - lastPicture, now);
    } else {
      governor.restart();
    }
    lastPicture = now;
    wasMoving = now - lastMove < STILL;
    return { hasMoved, isMoving: wasMoving };
  }

  return {
    /** begins with the map in a folder */
    open(folder: string) {
      stopped.abort();
      stopped = new AbortController();
      stopWaiting();
      renderer.clear();
      step = 0;
      lastMatrix = undefined;
      map = undefined;
      const { signal } = stopped;
      const { blocks, layers } = renderer;
      const reader = readTiles(
        { worker: page.startWorker(), folder, blocks, layers },
        {
          onTree(tree) {
            map = createMap(renderer, machine, tree, reader);
          },
          onTails(tails) {
            map?.addTails(tails);
            standOrRedraw();
          },
          onPiece(piece) {
            map?.arrive(piece);
            standOrRedraw();
          },
          onPicture(picture) {
            map?.arrive(picture);
            redrawIn(ARRIVALS);
          },
          onWalk(walk) {
            map?.setViews(walk.views);
            page.onWalk(walk);
          },
          onProgress(share) {
            page.onProgress(share);
          },
          onFailed: page.onFailed,
        },
        signal,
      );

      let isStanding = false;
      function standOrRedraw() {
        if (isStanding) {
          redrawIn(ARRIVALS);
        } else if (map?.isComplete()) {
          isStanding = true;
          page.onStands();
        }
      }
    },
    /** draws the map; says whether the next picture should follow at once */
    draw(scene: Scene) {
      const { hasMoved, isMoving } = watch(scene.matrix);
      if (isMoving) {
        step = 0;
        stopWaiting();
      }
      const { triangles, density } = effortNow();
      const most = Math.min(machine.limits.most.density, devicePixelRatio || 1);
      const { height, isNew } = renderer.resize(Math.min(density, most), most);
      const isOther = map?.prepare(scene, { triangles, height, isMoving }) ?? false;
      // somebody may walk against the end of the map: nothing changes then
      if (hasMoved || isNew || isOther) {
        renderer.draw(map?.plan, scene.matrix, scene.sky);
      }
      if (scene.feet || step === STEPS) {
        map?.askWalk();
      }

      if (!isMoving && step < STEPS) {
        redrawIn(STEP_LASTS, sharpen);
      } else if (map?.isBehind()) {
        // more has arrived than one picture could take
        redrawIn(0);
      }
      return isMoving;
    },
    clear() {
      stopped.abort();
      stopWaiting();
      map = undefined;
      renderer.clear();
    },
  };
}

/** what a picture is to be like */
interface Wanted {
  triangles: number;
  /** of the canvas, in its own pixels */
  height: number;
  isMoving: boolean;
}

/** what is known of the map that is open, and what of it is on the card */
function createMap(renderer: TileRenderer, machine: Machine, tree: Tree, reader: Reader) {
  const { tops, boxes, errors, children, vertices, triangles, first, pictures } = tree;
  const most = Math.max(machine.atRest, machine.limits.most.triangles);
  const { layers, isUnpacked } = renderer;
  const { pictureBytes: bytes, shares } = machine;
  const stacks = stacksFor(pictures, { bytes, shares, layers, isUnpacked });
  const room = { pages: machine.pages, triangles: Math.ceil(most * SPARE), stacks };
  renderer.open(room, pictures);

  const parents = parentsOf(children);
  const stay = vertices
    .subarray(0, first)
    .reduce((sum, count, piece) => sum + pagesFor(count, triangles[piece]), 0);
  const chooser = createChooser(tree);
  const sight = createSight(boxes);
  const hidden = createHidden(tree);
  /** how much worse the picture would be without a piece, if one looked at it from here */
  const weightOf = (piece: number) =>
    (errors[parents[piece]] / sight.distanceTo(piece)) *
    (hidden.isHidden(piece) ? BEHIND_WALLS : 1);
  const shelf = createShelf(children.length, { pages: machine.pages, first, weightOf });
  const wishes = createHeap(children.length + pictures.sides.length);
  const byDistance = createHeap(children.length);
  const near = { items: new Uint32Array(children.length), count: 0 };
  const scope = {
    isShown: (piece: number) => !hidden.isHidden(piece) && sight.isSeen(piece),
    distanceTo: sight.distanceTo,
    pixels: sight.pixels,
  };

  let places: ReturnType<typeof createPlaces> | undefined;
  let plan: ReturnType<typeof createPlan> | undefined;
  /** how many of the pieces are not there yet without which the map does not stand */
  let missing = first;
  const arrived: (Piece | Picture)[] = [];
  /** what the last choice was made for */
  let last = { triangles: 0, height: 0, hasDistant: false, isMoving: false, time: 0 };
  let wishedAt = 0;
  let hasAskedWalk = false;

  /** puts what has arrived on the card. This happens only right before a new choice: until then the picture on
   *  the screen needs everything where it was */
  function settle() {
    const until = performance.now() + SETTLING;
    while (arrived.length > 0 && performance.now() < until) {
      const one = arrived.shift();
      if (one && "piece" in one) {
        settlePiece(one);
      } else if (one) {
        settlePicture(one);
      }
    }
  }

  function settlePiece(piece: Piece) {
    const kept = shelf.isThere(piece.piece) ? undefined : shelf.add(piece);
    if (kept) {
      renderer.setPiece(piece, kept.pages);
    }
    reader.giveBack(piece.vertices.buffer);
  }

  function settlePicture({ picture, side, levels }: Picture) {
    const place = places?.settle(picture, side);
    if (place) {
      renderer.setPicture(place.texture, place.layer, levels);
    }
    reader.giveBack(levels[0].buffer);
  }

  /** picks the pieces, and puts those that are drawn in order: the nearest first */
  function choose(hasDistant: boolean, budget: Budget) {
    const shown = tops.filter((top) => hasDistant || !top.isDistant).map(({ piece }) => piece);
    chooser.choose(shown, scope, budget);
    shelf.begin();
    for (const list of [chooser.open, chooser.wanted]) {
      for (let i = 0; i < list.count; i += 1) {
        shelf.need(list.items[i]);
      }
    }

    const drawn = chooser.standIn(shown, shelf.isThere);
    byDistance.clear();
    for (let i = 0; i < drawn.count; i += 1) {
      shelf.need(drawn.items[i]);
      byDistance.push(drawn.items[i], -sight.distanceTo(drawn.items[i]));
    }
    near.count = drawn.count;
    for (let i = 0; i < near.count; i += 1) {
      near.items[i] = byDistance.pop();
    }
  }

  /** how large each picture shows on the pieces that are drawn */
  function measurePictures() {
    places?.begin();
    for (let i = 0; i < near.count; i += 1) {
      const kept = shelf.get(near.items[i]);
      const count = kept?.spans.length ?? 0;
      for (let run = 0; kept && run < count; run += 1) {
        const reach = kept.spans[run] * sight.pixelsAt(kept.boxes, run);
        places?.ask(kept.runs[run * RUN_NUMBERS], reach);
      }
    }
  }

  /** tells the worker what is missing: what stands in for a piece shows an error, and that is what it weighs */
  function wish(isMoving: boolean) {
    const now = performance.now();
    if (isMoving && now - wishedAt < WISHES_LAST) {
      return;
    }
    wishedAt = now;
    wishes.clear();
    for (const list of [chooser.open, chooser.wanted]) {
      for (let i = 0; i < list.count; i += 1) {
        const piece = list.items[i];
        if (!shelf.isThere(piece)) {
          wishes.push(piece, chooser.errorOf(parents[piece]));
        }
      }
    }
    places?.wishInto(wishes, isMoving);
    const count = Math.min(MOST_WISHES, wishes.count());
    reader.wish(Uint32Array.from({ length: count }, () => wishes.pop()));
  }

  return {
    get plan() {
      return plan;
    },
    addTails(tails: Tail[]) {
      renderer.addTails(tails);
      places = createPlaces(pictures, stacks, tails);
      plan = createPlan(shelf, room.triangles, stacks.length + tails.length);
    },
    arrive(one: Piece | Picture) {
      if ("piece" in one && one.piece < first) {
        // these stay for good, so they take nobody's place
        settlePiece(one);
        missing -= 1;
      } else {
        arrived.push(one);
      }
    },
    /** all that the map needs to stand is there */
    isComplete: () => places !== undefined && missing === 0,
    /** The floors are a large file. It waits until the map is sharp, or somebody walks */
    askWalk() {
      if (!hasAskedWalk) {
        hasAskedWalk = true;
        reader.walk();
      }
    },
    setViews: (views: Views) => hidden.setViews(views),
    /** something that has arrived still waits */
    isBehind: () => arrived.length > 0,
    /** chooses what is drawn, when the last choice does not do any more. Says whether that is something else now */
    prepare(scene: Scene, { triangles, height, isMoving }: Wanted) {
      const { shot, hasDistant, feet } = scene;
      const now = performance.now();
      const isHiddenElse = hidden.stand(feet);
      const isOld = isMoving ? now - last.time > CHOICE_LASTS : last.isMoving || arrived.length > 0;
      const isOther =
        last.triangles !== triangles || last.height !== height || last.hasDistant !== hasDistant;
      if (!places || !plan || !(isHiddenElse || isOld || isOther || !sight.covers(shot))) {
        return false;
      }

      last = { triangles, height, hasDistant, isMoving, time: now };
      settle();
      sight.aim({ shot, height, slack: Math.max(SLACK.least, shot.distance * SLACK.share) });
      const pages = Math.floor((machine.pages - stay) * (isMoving ? MOVING : 1));
      choose(hasDistant, { triangles, pages, pixels: PIXELS });
      measurePictures();
      plan.make(near, places.textures);
      renderer.setPlan(plan, places.layers);
      wish(isMoving);
      return true;
    },
  };
}

/** how far the camera may move before the pieces are chosen again: metres, or a share of how far away it is from
 *  what it circles */
const SLACK = { least: 0.6, share: 0.03 };

function parentsOf(children: Uint32Array) {
  const parents = new Uint32Array(children.length);
  children.forEach((child, piece) => {
    if (child > 0) {
      parents[child] = piece;
      parents[child + 1] = piece;
    }
  });
  return parents;
}

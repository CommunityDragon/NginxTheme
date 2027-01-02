// The viewer of the maps one can walk through, VALORANT's and 2XKO's: which map shows, and from where, as
// signals the components read, and the actions behind their buttons. A map is drawn from its tiles
// (lib/tiles/tiles.ts): it stands after the first few of them, and a picture is drawn only when something
// changed (../clock.ts).
import { batch, computed, signal } from "@preact/signals";
import type { StageOptions, ViewHost } from "../../../../lib/embed-view.ts";
import { pageAddress } from "../../../../lib/page-address.ts";
import { type Shot, viewFrom } from "../../../../lib/scene/view.ts";
import { FLOOR, machineFor, SMALL, TILE_GUARD } from "../../../../lib/tiles/machines.ts";
import { createTileRenderer, type TileRenderer } from "../../../../lib/tiles/renderer.ts";
import { createTiles, type Tiles } from "../../../../lib/tiles/tiles.ts";
import { newPage, pageDepth } from "../../../../lib/view-pages.ts";
import { showSubject } from "../../../../lib/view-subject.ts";
import { isLikePhone } from "../../../../lib/viewer/device.ts";
import { createGuard, tabStore, watchStage } from "../../../../lib/viewer/guard.ts";
import { createClock } from "../clock.ts";
import { createListSheet } from "../list-sheet.ts";
import { type Picked, readAddress, type Stay, writeAddress } from "./address.ts";
import { footOf } from "./callouts.ts";
import { type Floors, floorsOf } from "./floors.ts";
import type { Callout, ListedWorld, WorldGame } from "./games.ts";
import { createGlide } from "./glide.ts";
import { createLabels, rankOf } from "./labels.ts";
import { landAt } from "./landing.ts";
import { folderOf, loadWorlds, tilesOf, type WorldList } from "./maps.ts";
import type { Overview } from "./overview.ts";
import { createWalk, EYES, type Stick, shotOf, type Walk } from "./walk.ts";

/** `none` is a version without maps, `missing` a map that it does not have */
export type Status = "loading" | "ready" | "none" | "missing" | "failed";
export type WorldViewer = ReturnType<typeof createWorldViewer>;

/** from higher than this, in metres over the ground, the scenery round a map would lie over it */
const HIGH_UP = 30;
/** the address follows the camera once that has been still for so many ms */
const ADDRESS_AFTER = 250;
/** how a press on a name changes the distance (lookAt) */
const NEARER = 0.45;

/** the parts of the stage */
export interface StageParts {
  canvas: HTMLCanvasElement;
  /** what takes the mouse, the fingers and the keys from above: the canvas with the names over it */
  view: HTMLElement;
  /** what takes them when walking */
  pad: HTMLElement;
}

export function createWorldViewer(
  ext: ViewHost,
  game: WorldGame,
  { address = pageAddress, isClear = false, isAlone = false, isSmall = false }: StageOptions = {},
) {
  const version = ext.route.patch || ext.route.home;
  const isPhone = isLikePhone();
  const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const guard = createGuard(tabStore(), TILE_GUARD);

  const status = signal<Status>("loading");
  /** how far the map is, 0 to 1 */
  const progress = signal(0);
  const list = signal<WorldList | undefined>(undefined);
  const asked = () => readAddress(address.now());
  const id = signal(asked().map || game.first);
  const isWalking = signal(false);
  const hasNames = signal(!isSmall);
  const canDraw = signal(true);
  /** the finger that walks, on a touch screen */
  const stick = signal<Stick | undefined>(undefined);
  /** whether the camera has left the view the map opened with */
  const isMoved = signal(false);

  const entry = computed(() =>
    list.value?.groups.flatMap(({ maps }) => maps).find((candidate) => candidate.id === id.value),
  );
  const name = computed(() => entry.value?.name ?? "");
  /** what an address without a map opens: the usual one, or the first that the version has */
  const usual = () => {
    const maps = list.value?.groups.flatMap((group) => group.maps) ?? [];
    return (maps.find((candidate) => candidate.id === game.first) ?? maps[0])?.id ?? game.first;
  };
  const callouts = computed((): Callout[] =>
    [...(entry.value?.world.places ?? [])].sort((one, other) => one.name.localeCompare(other.name)),
  );
  const fileUrl = computed(() => entry.value && folderOf(version) + entry.value.world.file);

  // ---- loading ----

  let load = new AbortController();
  let floors: Floors | undefined;
  ext.signal.addEventListener("abort", () => load.abort(), { once: true });

  async function loadList() {
    list.value ??= await loadWorlds(game, version, ext);
    return list.value.groups.length > 0;
  }

  async function open({ map, ...stay }: Picked) {
    load.abort();
    load = new AbortController();
    const { signal: stopped } = load;
    tiles?.clear();
    floors = undefined;
    batch(() => {
      id.value = map || usual();
      status.value = "loading";
      progress.value = 0;
      isWalking.value = stay.eyes !== undefined;
    });

    try {
      const hasMaps = await loadList();
      stopped.throwIfAborted();
      id.value = map || usual();
      const { value: opened } = entry;
      if (!isAlone) {
        showSubject(map && opened ? { name: opened.name, params: { map } } : undefined);
      }
      if (!opened) {
        status.value = hasMaps ? "missing" : "none";
        return;
      }
      settle(opened.world, stay);
      guard.begin();
      if (tiles) {
        tiles.open(tilesOf(version, opened.world.key));
      } else {
        status.value = "ready";
      }
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        status.value = "failed";
      }
    }
  }

  const startTiles = (on: TileRenderer) => {
    const most = isSmall ? SMALL : machineFor({ ...on, isPhone });
    return createTiles(on, guard.level() > 0 ? FLOOR : most, {
      startWorker: () =>
        new Worker(new URL("../../../../workers/tiles/worker.ts", import.meta.url), {
          type: "module",
        }),
      onStands() {
        status.value = "ready";
        clock.redraw();
      },
      onProgress(share) {
        progress.value = share;
      },
      onFailed(isMissing) {
        status.value = isMissing ? "none" : "failed";
      },
      isOnlySeen: isAlone,
      onWalk({ levels }) {
        const { value: shown } = entry;
        if (shown) {
          floors = floorsOf(levels);
          walk?.setGround(game.areaOf(shown.world), floors);
        }
      },
      redraw: () => clock.redraw(),
    });
  };

  /** puts the cameras where a map starts, or where the address has them */
  function settle(world: ListedWorld, { spot, eyes }: Stay) {
    glide = undefined;
    overview?.open(world, spot);
    walk?.setGround(game.areaOf(world), undefined);
    if (eyes) {
      walk?.stand(eyes);
    }
  }

  // ---- the address ----

  /** where the camera is, for the address */
  const stay = (): Stay => (isWalking.value ? { eyes: walk?.eyes() } : { spot: overview?.spot() });

  /** the map that every visitor sees first has a name in the address once somebody picked it */
  function saveAddress(map = asked().map) {
    address.write(writeAddress({ map, ...stay() }));
  }

  let saving = 0;
  function saveSoon() {
    clearTimeout(saving);
    saving = window.setTimeout(() => {
      if (status.value === "ready") {
        saveAddress();
      }
    }, ADDRESS_AFTER);
  }

  /** a stage that is alone has no sheets, and no part in the history of the page */
  const pageEnded = isAlone ? AbortSignal.abort() : ext.signal;
  const lists = createListSheet(pageEnded);
  window.addEventListener(
    "popstate",
    () => {
      if (lists.isClosing()) {
        return;
      }
      clearTimeout(saving);
      const picked = asked();
      const { value: shown } = entry;
      if ((picked.map || usual()) !== id.value || status.value !== "ready" || !shown) {
        open(picked);
        return;
      }

      startGlide();
      if (picked.eyes) {
        walk?.stand(picked.eyes);
      } else {
        overview?.open(shown.world, picked.spot);
      }

      // the keys were the map's: they still are
      const { activeElement: focused } = document;
      const hasKeys = parts?.pad === focused || parts?.canvas === focused;
      isWalking.value = picked.eyes !== undefined;
      if (hasKeys) {
        focusSoon(picked.eyes ? "pad" : "view");
      }
      walk?.free();
      clock.redraw();
    },
    { signal: pageEnded },
  );

  // ---- walking ----

  /** how many pages were before the one from which one came down, so that leaving goes back to it */
  let depthAbove = -1;

  /** comes down to the ground at a callout, or where the camera looks */
  function walkTo(callout?: Callout) {
    const { value: shown } = entry;
    if (!shown || !overview || !renderer || status.value !== "ready") {
      return;
    }
    const eyes = callout
      ? landAt(footOf(callout, callouts.value), floors)
      : comeDown(shown.world, overview);
    startGlide();
    if (!isWalking.value) {
      clearTimeout(saving);
      saveAddress();
      depthAbove = pageDepth();
      newPage();
    }
    walk?.stand(eyes);
    isWalking.value = true;
    saveAddress();
    focusSoon("pad");
  }

  /** goes nearer to a callout, seen from where the camera is */
  function lookAt(callout: Callout) {
    const { value: shown } = entry;
    if (!shown || !overview || !lastShot || status.value !== "ready") {
      return;
    }
    startGlide();
    const { turn, tilt, distance } = lastShot;
    const target = footOf(callout, callouts.value);
    overview.open(shown.world, { target, turn, tilt, distance: distance * NEARER });
    clock.redraw();
  }

  function comeDown(world: ListedWorld, from: Overview<ListedWorld>) {
    const spot = from.spot();
    const { x, z, turn } = spot
      ? { x: spot.target[0], z: spot.target[2], turn: spot.turn }
      : game.entranceOf(world);
    const near = game.groundAt(world, x, z) ?? floors?.usual ?? heightOf(world);
    return landAt([x, floors?.closest(x, z, near) ?? near, z], floors, turn);
  }

  /** back to the view of the whole map */
  function leave() {
    if (!isWalking.value) {
      return;
    }
    walk?.free();
    if (depthAbove >= 0 && pageDepth() === depthAbove + 1) {
      history.back();
    } else {
      startGlide();
      isWalking.value = false;
      clock.redraw();
      saveAddress();
    }
    depthAbove = -1;
    focusSoon("view");
  }

  /** the keys go to what the visitor has just started to use, once it is there */
  const focusSoon = (part: "pad" | "view") =>
    setTimeout(() => {
      const element = part === "pad" ? parts?.pad : parts?.canvas;
      element?.focus({ preventScroll: true });
      showStage();
    });

  /** on a phone the lists are under the stage: what was picked there shows up out of sight */
  const showStage = () =>
    parts?.view.scrollIntoView({ block: "nearest", behavior: isCalm ? "auto" : "smooth" });

  // ---- drawing ----

  const heightOf = ({ camera }: ListedWorld) => camera.target[1];

  let parts: StageParts | undefined;
  /** where the camera was on the last canvas: the next one begins there */
  let left: Stay | undefined;
  let renderer: TileRenderer | undefined;
  let tiles: Tiles | undefined;
  let overview: Overview<ListedWorld> | undefined;
  let walk: Walk | undefined;
  let glide: ReturnType<typeof createGlide> | undefined;
  const labels = createLabels<Callout>(rankOf);
  let lastShot: Shot | undefined;

  const clock = createClock({ draw });

  /** the next picture starts from where the camera is now, and the ones after it bring it to its new place */
  function startGlide() {
    glide = lastShot && !isCalm ? createGlide(lastShot) : undefined;
  }

  function draw(passed: number) {
    const { value: shown } = entry;
    if (!tiles || !overview || !walk || !parts || !shown || status.value !== "ready") {
      return false;
    }
    const { clientWidth, clientHeight } = parts.canvas;
    const aspect = clientWidth / Math.max(1, clientHeight);
    const isMoving = (isWalking.value ? walk : overview).move(passed);
    const eyes = walk.eyes();
    const goal = isWalking.value ? shotOf(eyes, aspect, game.far) : overview.shot(aspect);
    const between = glide?.(passed, goal);
    glide = between && glide;
    lastShot = between ?? goal;

    const view = viewFrom(lastShot);
    const [x, y, z] = eyes.place;
    const isDrawnOn = tiles.draw({
      shot: lastShot,
      matrix: view.viewProjection,
      sky: game.sky,
      hasDistant: view.eye[1] < heightOf(shown.world) + HIGH_UP,
      feet: isWalking.value && !glide ? [x, y - EYES, z] : undefined,
    });
    if (hasNames.value && !isWalking.value) {
      labels.place(view.viewProjection, callouts.value);
    }

    isMoved.value = isWalking.value || overview.spot() !== undefined;
    saveSoon();
    return isDrawnOn || isMoving || glide !== undefined;
  }

  /** draws on the stage until `gone` */
  function attach(stage: StageParts, gone: AbortSignal) {
    const { canvas, view, pad } = stage;
    const { redraw } = clock;
    parts = stage;
    overview = game.openOverview(view, { redraw, signal: gone });
    walk = createWalk(pad, { stick, redraw, onRest: saveSoon, onLeave: leave, signal: gone });
    const start = () => {
      const isSmooth = !isPhone && guard.level() === 0;
      renderer = createTileRenderer(canvas, { isSmooth, isClear });
      tiles = renderer && startTiles(renderer);
      canDraw.value = renderer !== undefined;
      if (guard.isTooMuch()) {
        status.value = "failed";
        loadList().catch(console.error);
        return;
      }
      // what was on the card is gone with it
      open({
        map: asked().map,
        ...(status.value === "ready" ? (left ?? stay()) : asked()),
      });
      left = undefined;
    };
    start();

    const isOpen = () => entry.value !== undefined;
    watchStage(canvas, { keeper: guard, isOpen, onRestored: start, signal: gone });
    const watch = new ResizeObserver(redraw);
    watch.observe(canvas);
    gone.addEventListener("abort", () => {
      watch.disconnect();
      clock.stop();
      clearTimeout(saving);
      left = stay();
      tiles?.clear();
      renderer?.dispose();
      tiles = undefined;
      renderer = undefined;
      parts = undefined;
    });
  }

  return {
    game,
    version,
    status,
    progress,
    list,
    lists,
    id,
    entry,
    name,
    callouts,
    fileUrl,
    isWalking,
    hasNames,
    canDraw,
    isMoved,
    stick,
    labels,
    attach,
    walkTo,
    lookAt,
    leave,
    pick(wanted: string) {
      if (wanted === id.value && status.value === "ready") {
        return;
      }
      clearTimeout(saving);
      newPage();
      address.write(writeAddress({ map: wanted }));
      open({ map: wanted });
      showStage();
    },
    toggleNames() {
      hasNames.value = !hasNames.value;
      // the names are there with the next picture
      setTimeout(clock.redraw);
    },
    /** the names over the map are there, or there are others */
    placeNames: () => clock.redraw(),
    /** opens what the address asks for */
    retry: () => open(asked()),
    /** nothing is drawn or fetched while nobody looks */
    rest(isOutOfSight: boolean) {
      clock.rest(isOutOfSight);
      if (isOutOfSight) {
        tiles?.rest();
      }
    },
    reset() {
      overview?.reset();
      clock.redraw();
    },
    zoomBy: (factor: number) => overview?.zoomBy(factor),
    /** circles the map by so many radians; false where it goes no further that way, and for who walks */
    turnBy: (angle: number) =>
      status.value === "ready" && !isWalking.value && overview?.turnBy(angle) === true,
  };
}

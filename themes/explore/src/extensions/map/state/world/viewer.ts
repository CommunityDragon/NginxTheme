// The viewer of the maps that are .glb files, VALORANT's and 2XKO's: which map shows, and from where, as
// signals the components read, and the actions behind their buttons. A map is there once it is read
// (reader.ts); from then on a picture is drawn only when something changed (../clock.ts).
import { batch, computed, signal } from "@preact/signals";
import type { PageExt } from "../../../../api";
import { isMissing, startDownloads } from "../../../../lib/scene/downloads.ts";
import { type Shot, viewFrom } from "../../../../lib/scene/view.ts";
import { newPage, pageDepth } from "../../../../lib/view-pages.ts";
import { showSubject } from "../../../../lib/view-subject.ts";
import { createClock } from "../clock.ts";
import { type Picked, readAddress, type Stay, writeAddress } from "./address.ts";
import { footOf } from "./callouts.ts";
import { type Floors, floorsOf } from "./floors.ts";
import type { Callout, ListedWorld, WorldGame } from "./games.ts";
import { createGlide } from "./glide.ts";
import { createLabels } from "./labels.ts";
import { landAt } from "./landing.ts";
import { folderOf, loadWorlds, type WorldList } from "./maps.ts";
import type { Overview } from "./overview.ts";
import { readWorld } from "./reader.ts";
import { createWorldRenderer, type WorldRenderer } from "./renderer.ts";
import { createWalk, type Stick, shotOf, type Walk } from "./walk.ts";
import { createKeeper, tabStore } from "./weight.ts";

/** `none` is a version without maps, `missing` a map that it does not have */
export type Status = "loading" | "ready" | "none" | "missing" | "failed";
export type WorldViewer = ReturnType<typeof createWorldViewer>;

/** how much is drawn: where that takes too long the next one of these is taken */
interface Quality {
  /** the scenery far away, round the map */
  hasDistant: boolean;
  /** canvas pixels for a CSS pixel, at most */
  density: number;
  /** what reaches less far than this many CSS pixels is left out */
  smallest: number;
}

const QUALITIES: Quality[] = [
  { hasDistant: true, density: 2, smallest: 1.5 },
  { hasDistant: true, density: 1.5, smallest: 2.5 },
  { hasDistant: true, density: 1.5, smallest: 5 },
  { hasDistant: false, density: 1.25, smallest: 5 },
  { hasDistant: false, density: 1, smallest: 8 },
];

/** fewer than 25 pictures a second are too few */
const TOO_LATE = 40;

/** the longest side of the pictures that a map wears */
const LARGEST_PICTURE = 2048;
/** how much of the wait is the download; unpacking the pictures is the rest */
const DOWNLOAD_SHARE = 0.85;
/** from higher than this, in metres over the ground, the scenery round a map would lie over it */
const HIGH_UP = 30;
/** the address follows the camera once that has been still for so many ms */
const ADDRESS_AFTER = 250;

/** the parts of the stage */
export interface StageParts {
  canvas: HTMLCanvasElement;
  /** what takes the mouse, the fingers and the keys from above: the canvas with the names over it */
  view: HTMLElement;
  /** what takes them when walking */
  pad: HTMLElement;
}

export function createWorldViewer(ext: PageExt, game: WorldGame) {
  const version = ext.route.patch || ext.route.home;
  const isPhone = matchMedia("(pointer: coarse)").matches;
  const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const keeper = createKeeper(tabStore(), isPhone);

  const status = signal<Status>("loading");
  /** how far the map is, 0 to 1 */
  const progress = signal(0);
  const list = signal<WorldList | undefined>(undefined);
  const id = signal(readAddress(location).map || game.first);
  const isWalking = signal(false);
  const hasNames = signal(true);
  const canDraw = signal(true);
  /** the finger that walks, on a touch screen */
  const stick = signal<Stick | undefined>(undefined);
  /** whether the camera has left the view the map opened with */
  const isMoved = signal(false);

  const entry = computed(() =>
    list.value?.groups.flatMap(({ maps }) => maps).find((candidate) => candidate.id === id.value),
  );
  const name = computed(() => entry.value?.name ?? "");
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
    renderer?.clear();
    floors = undefined;
    batch(() => {
      id.value = map || game.first;
      status.value = "loading";
      progress.value = 0;
      isWalking.value = stay.eyes !== undefined;
    });

    try {
      const hasMaps = await loadList();
      stopped.throwIfAborted();
      const { value: opened } = entry;
      showSubject(map && opened ? { name: opened.name, params: { map } } : undefined);
      if (!opened) {
        status.value = hasMaps ? "missing" : "none";
        return;
      }
      settle(opened.world, stay);
      keeper.begin();
      await read(opened.world, stopped);
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        status.value = isMissing(error) ? "missing" : "failed";
      }
    }
  }

  /** gets a map and puts it on the card */
  async function read(world: ListedWorld, stopped: AbortSignal) {
    const downloads = startDownloads(stopped, (share) => {
      progress.value = share * DOWNLOAD_SHARE;
    });
    if (!renderer) {
      status.value = "ready";
      return;
    }
    const file = await downloads.bytes(`${folderOf(version)}${world.file}`, world.bytes);
    const area = game.areaOf(world);
    const pictureLimits = { longest: LARGEST_PICTURE, room: keeper.weight().pictureRoom };
    let pictures = 1;
    let done = 0;

    await readWorld(
      { file, area, pictures: pictureLimits },
      {
        onPack(pack, stacks) {
          pictures = stacks.reduce((sum, { count }) => sum + count, 0);
          renderer?.setWorld(pack, stacks);
        },
        onPicture(slot, image) {
          renderer?.setPicture(slot, image);
          done += 1;
          progress.value = DOWNLOAD_SHARE + (done / pictures) * (1 - DOWNLOAD_SHARE);
        },
        onDressed() {
          renderer?.finish();
          status.value = "ready";
          clock.redraw();
        },
        onFloors(levels) {
          floors = floorsOf(levels);
          walk?.setGround(area, floors);
        },
      },
      stopped,
    );
  }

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
  function saveAddress(map = readAddress(location).map) {
    history.replaceState(history.state, "", writeAddress({ map, ...stay() }));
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

  window.addEventListener(
    "popstate",
    () => {
      clearTimeout(saving);
      const picked = readAddress(location);
      const { value: shown } = entry;
      if ((picked.map || game.first) !== id.value || status.value !== "ready" || !shown) {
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
    { signal: ext.signal },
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
  let renderer: WorldRenderer | undefined;
  let overview: Overview<ListedWorld> | undefined;
  let walk: Walk | undefined;
  let glide: ReturnType<typeof createGlide> | undefined;
  const labels = createLabels();
  let { quality } = keeper.weight();
  let isOnItsWay = false;
  let lastShot: Shot | undefined;

  const clock = createClock({
    draw,
    isLively: () => isOnItsWay,
    ease() {
      const isLast = quality === QUALITIES.length - 1;
      quality += isLast ? 0 : 1;
      return !isLast;
    },
    tooLate: TOO_LATE,
  });

  /** the next picture starts from where the camera is now, and the ones after it bring it to its new place */
  function startGlide() {
    glide = lastShot && !isCalm ? createGlide(lastShot) : undefined;
  }

  function draw(passed: number) {
    isOnItsWay = false;
    const { value: shown } = entry;
    if (!renderer || !overview || !walk || !parts || !shown || status.value !== "ready") {
      return false;
    }
    const { hasDistant, density, smallest } = QUALITIES[quality];
    const aspect = renderer.resize(Math.min(density, devicePixelRatio || 1));
    const isMoving = (isWalking.value ? walk : overview).move(passed);
    const goal = isWalking.value ? shotOf(walk.eyes(), aspect, game.far) : overview.shot(aspect);
    const between = glide?.(passed, goal);
    glide = between && glide;
    lastShot = between ?? goal;

    const view = viewFrom(lastShot);
    const pixel = (2 * Math.tan(lastShot.angle / 2)) / Math.max(1, parts.canvas.clientHeight);
    renderer.draw({
      view,
      sky: game.sky,
      hasDistant: hasDistant && view.eye[1] < heightOf(shown.world) + HIGH_UP,
      smallest: smallest * pixel,
    });
    if (hasNames.value && !isWalking.value) {
      labels.place(view.viewProjection, callouts.value);
    }

    isMoved.value = isWalking.value || overview.spot() !== undefined;
    saveSoon();
    isOnItsWay = isMoving || glide !== undefined;
    return isOnItsWay;
  }

  /** draws on the stage until `gone` */
  function attach(stage: StageParts, gone: AbortSignal) {
    const { canvas, view, pad } = stage;
    const { redraw } = clock;
    parts = stage;
    overview = game.openOverview(view, { redraw, signal: gone });
    walk = createWalk(pad, { stick, redraw, onRest: saveSoon, onLeave: leave, signal: gone });
    const start = () => {
      const { isSmooth, quality: first } = keeper.weight();
      renderer = createWorldRenderer(canvas, isSmooth);
      canDraw.value = renderer !== undefined;
      quality = Math.max(quality, first);
      if (keeper.isTooMuch()) {
        status.value = "failed";
        loadList().catch(console.error);
        return;
      }
      // what was on the card is gone with it
      open({
        map: readAddress(location).map,
        ...(status.value === "ready" ? stay() : readAddress(location)),
      });
    };
    start();

    const onLost = (e: Event) => {
      e.preventDefault();
      // a phone may take the graphics card away from a page in the background; from one in sight, it was too much
      if (!document.hidden) {
        keeper.lighten();
      }
    };
    canvas.addEventListener("webglcontextlost", onLost, { signal: gone });
    canvas.addEventListener("webglcontextrestored", start, { signal: gone });

    const onSight = () => (document.hidden || !entry.value ? keeper.rest() : keeper.begin());
    document.addEventListener("visibilitychange", onSight, { signal: gone });
    window.addEventListener("pagehide", keeper.rest, { signal: gone });
    window.addEventListener("pageshow", onSight, { signal: gone });
    const watch = new ResizeObserver(redraw);
    watch.observe(canvas);
    gone.addEventListener("abort", () => {
      keeper.rest();
      watch.disconnect();
      clock.stop();
      clearTimeout(saving);
      renderer?.dispose();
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
    leave,
    pick(wanted: string) {
      if (wanted === id.value && status.value === "ready") {
        return;
      }
      clearTimeout(saving);
      newPage();
      history.replaceState(history.state, "", writeAddress({ map: wanted }));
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
    retry: () => open(readAddress(location)),
    reset() {
      overview?.reset();
      clock.redraw();
    },
    zoomBy: (factor: number) => overview?.zoomBy(factor),
  };
}

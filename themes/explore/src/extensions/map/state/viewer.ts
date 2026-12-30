// The map viewer: which map shows and which version of it, as signals the components read, and the actions
// behind their buttons. It draws only when something changed (clock.ts).
import { batch, computed, signal } from "@preact/signals";
import { type PageExt, patchRoot } from "../../../api";
import { type Downloads, isMissing, startDownloads } from "../../../lib/scene/downloads.ts";
import { offerGlb } from "../../../lib/scene/glb-file.ts";
import { askedIn, type Picks, picksHash, readPicks } from "./address.ts";
import { createClock } from "./clock.ts";
import type { EffectStage } from "./effects.ts";
import { loadFigures } from "./figures.ts";
import { grassIn, type LoadedMap, loadMap } from "./files.ts";
import { createFlight, type Flight } from "./flight.ts";
import type { Group } from "./group.ts";
import { tabStore, watchStage } from "./guard.ts";
import { type Layers, whatShows, whoStands, writtenIn } from "./layers.ts";
import { firstMapIn, loadMaps, type MapList, wordsOf } from "./names.ts";
import { isOnPhone, loadPictures } from "./pictures.ts";
import type { Placement } from "./placements.ts";
import { createMapRenderer, type MapRenderer, type Piece } from "./renderer.ts";
import { makeMapGlb } from "./save.ts";
import { createKeeper } from "./weight.ts";

/** "empty" is a map whose file has nothing to draw */
export type Status = "loading" | "ready" | "empty" | "missing" | "failed";
export type MapViewer = ReturnType<typeof createMapViewer>;

/** hundreds of pictures come in one by one: the map is drawn with the new ones this often, in ms */
const PICTURE_PAUSE = 150;

export function createMapViewer(ext: PageExt) {
  const patch = ext.route.patch || ext.route.home;
  const root = patchRoot(ext.CD);
  const asked = askedIn(ext.route.prefix, location.search);
  /** the map of the address without its hash. The list says which one that is where only a folder is named */
  let opened = asked.map;
  const first = readPicks(location.hash);
  /** a phone has no room for a second copy of what is on the graphics card: it gets that again when needed */
  const isSlim = isOnPhone();
  const keeper = createKeeper(tabStore(), isSlim);
  const { hasExtras } = keeper.weight();

  const status = signal<Status>("loading");
  /** how far the map's shape is, 0 to 1 */
  const progress = signal(0);
  const id = signal(first.map ?? opened ?? "");
  const map = signal<LoadedMap | undefined>(undefined);
  const layers = signal<Layers>({ layer: 1, pit: 1 });
  /** says which pieces show in them */
  const shows = computed(() =>
    map.value ? whatShows(map.value.choices, map.value.rules, layers.value) : () => false,
  );
  const list = signal<MapList | undefined>(undefined);
  /** whether what stands on the map shows: turrets, monsters, animals */
  const hasFigures = signal(hasExtras && !first.isBare);
  /** whether its effects play: fires, waterfalls, glows */
  const hasEffects = signal(hasExtras && !first.isPlain);
  /** says which of them stand there */
  const stands = computed(() =>
    map.value ? whoStands(map.value.rules, layers.value) : () => false,
  );
  const canDraw = signal(true);
  /** whether the camera has left the view the map opened with */
  const isMoved = signal(false);
  /** how many pictures of the file that is being saved are in */
  const saving = signal<{ done: number; total: number } | undefined>(undefined);

  const entry = computed(() =>
    list.value?.groups.flatMap(({ maps }) => maps).find((candidate) => candidate.id === id.value),
  );
  const name = computed(() => entry.value?.name ?? wordsOf(id.value.split("/")[1] ?? ""));

  // ---- loading ----

  let load = new AbortController();
  let current = startDownloads(load.signal, () => {});
  /** settles when the map's pictures are in, as far as they come */
  let pictured: Promise<void> = Promise.resolve();
  /** settles when its figures are */
  let gathered: Promise<void> = Promise.resolve();
  ext.signal.addEventListener("abort", () => load.abort(), { once: true });
  const listed = loadMaps(patch, ext.t("howlingAbyss")).then((maps) => {
    opened ??= firstMapIn(maps, asked.folder);
    batch(() => {
      list.value = maps;
      id.value ||= opened ?? "";
    });
  }, console.error);

  async function open(picks: Picks) {
    load.abort();
    load = new AbortController();
    const { signal: stopped } = load;
    const downloads = startDownloads(stopped, (share) => {
      progress.value = share;
    });
    current = downloads;
    batch(() => {
      status.value = "loading";
      progress.value = 0;
    });

    try {
      // the list has the map's size, which the progress counts with
      await listed;
      const loaded = await loadMap(root, id.value, entry.value?.size ?? 0, downloads);
      stopped.throwIfAborted();
      keeper.begin();
      show(loaded, picks);
      const isShown = (piece: Piece) => shows.value(piece);
      fetchFigures(downloads);
      fetchEffects(stopped);
      pictured = loadPictures(root, loaded, isShown, downloads, (path, image) => {
        renderer?.setPicture(path, image);
        if (isSlim) {
          image?.close();
        } else if (image) {
          images.set(path, image);
        }
        redrawSoon();
      });
      await pictured;
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        status.value = isMissing(error) ? "missing" : "failed";
      }
    }
  }

  /** the map's figures, once: they are not asked for while the visitor wants none */
  function fetchFigures(downloads: Downloads) {
    const { value: shown } = map;
    if (!shown || !hasFigures.value || shown === peopled) {
      return;
    }
    peopled = shown;
    const isShown = (placement: Placement) => stands.value(placement);
    gathered = loadFigures(root, shown.placements, isShown, downloads, (group) => {
      groups.push(group);
      renderer?.addFigures(group);
      redrawSoon();
    }).catch((error) => {
      if (!downloads.signal.aborted) {
        console.error(error);
      }
    });
  }

  /** makes the map's effects ready, once: they fetch what they are made of when they come into view */
  function fetchEffects(stopped: AbortSignal) {
    const { value: shown } = map;
    const isNew = shown !== undefined && shown !== lit;
    if (!isNew || !hasEffects.value || shown.effects.placed.length === 0) {
      return;
    }
    lit = shown;
    import("./effects.ts").then(({ createEffectStage }) => {
      if (stopped.aborted) {
        return;
      }
      const downloads = startDownloads(stopped, () => {});
      stage = createEffectStage(`${root}game/`, shown.effects, downloads, redrawSoon);
      if (renderer) {
        stage.attach(renderer.context);
      }
      redraw();
    }, console.error);
  }

  function show(loaded: LoadedMap, { layers: picked, stand }: Picks) {
    const { layers: versions, pits, start } = loaded.choices;
    batch(() => {
      status.value = loaded.pieces.some(({ material }) => material.picture) ? "ready" : "empty";
      map.value = loaded;
      layers.value = {
        layer: versions.some(({ bit }) => bit === picked.layer) ? (picked.layer ?? 1) : start.layer,
        pit: pits.some(({ bit }) => bit === picked.pit) ? (picked.pit ?? 1) : start.pit,
      };
    });
    images.clear();
    groups = [];
    stage = undefined;
    upload();
    flight?.land(loaded.ground, stand);
    isMoved.value = flight?.stand() !== undefined;
    redraw();
  }

  function writeAddress() {
    if (!map.value) {
      return;
    }
    const { start } = map.value.choices;
    const { layer, pit } = layers.value;
    const hash = picksHash({
      map: id.value === opened ? undefined : id.value,
      layers: {
        layer: layer === start.layer ? undefined : layer,
        pit: pit === start.pit ? undefined : pit,
      },
      stand: flight?.stand(),
      isBare: !hasFigures.value,
      isPlain: !hasEffects.value,
    });
    history.replaceState(history.state, "", hash || location.pathname + location.search);
  }

  // ---- saving ----

  /** hands the visitor what shows now as a .glb */
  async function save() {
    const saved = map.value;
    if (!saved || saving.value) {
      return;
    }
    const { signal: stopped } = load;
    const { layers: versions, start } = saved.choices;
    const { layer } = layers.value;
    const version = layer === start.layer ? undefined : versions.find(({ bit }) => bit === layer);
    saving.value = { done: 0, total: 0 };

    try {
      await gathered;
      const { geometry, pieces } = saved.geometry
        ? saved
        : await loadMap(root, saved.id, entry.value?.size ?? 0, current);
      stopped.throwIfAborted();
      if (!geometry) {
        return;
      }
      const { file, missing } = await makeMapGlb({
        root,
        name: name.value,
        map: saved,
        geometry,
        pieces: pieces.filter(shows.value),
        figures: standing(),
        seconds: clock.seconds(),
        layer,
        images,
        pictured,
        onProgress: (done, total) => {
          saving.value = { done, total };
        },
        signal: stopped,
      });

      offerGlb(file, [saved.id.replace("/", "_"), version?.text].filter(Boolean).join("_"));
      if (missing > 0) {
        ext.toast(ext.t("partial", { n: missing }));
      }
    } catch (error) {
      if (!stopped.aborted) {
        console.error(error);
        ext.toast(ext.t("saveFailed"));
      }
    } finally {
      saving.value = undefined;
    }
  }

  /** the figures that show now */
  const standing = () =>
    hasFigures.value
      ? groups
          .map((group) => ({ ...group, places: group.places.filter(stands.value) }))
          .filter(({ places }) => places.length > 0)
      : [];

  // ---- drawing ----

  let renderer: MapRenderer | undefined;
  let flight: Flight | undefined;
  /** the map's pictures and its figures, for a card that comes back empty */
  const images = new Map<string, ImageBitmap>();
  let groups: Group[] = [];
  /** the map whose figures are here or on their way */
  let peopled: LoadedMap | undefined;
  /** its effects, and the map whose they are or will be */
  let stage: EffectStage | undefined;
  let lit: LoadedMap | undefined;
  /** a small screen gets tired of it, and some visitors do too */
  const isStill =
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    matchMedia("(pointer: coarse)").matches;
  const clock = createClock({
    draw,
    isLively: () =>
      !isStill &&
      ((hasFigures.value && renderer?.isLively() === true) ||
        (hasEffects.value && stage?.isLively() === true)),
    ease: () => hasEffects.value && stage?.ease() === true,
  });
  const { redraw } = clock;

  /** draws on the canvas until `gone` */
  function attach(canvas: HTMLCanvasElement, gone: AbortSignal) {
    const onRest = () => {
      isMoved.value = flight?.stand() !== undefined;
      writeAddress();
    };
    flight = createFlight(canvas, { redraw, onRest, signal: gone });
    const start = () => {
      renderer = createMapRenderer(canvas);
      canDraw.value = renderer !== undefined;
      if (keeper.isTooMuch()) {
        load.abort();
        status.value = "failed";
      } else if (isSlim && map.value) {
        open({ layers: layers.value, stand: flight?.stand() });
      } else {
        upload();
        redraw();
      }
    };
    start();

    const isOpen = () => map.value !== undefined;
    watchStage(canvas, { keeper, isOpen, onRestored: start, signal: gone });
    const watch = new ResizeObserver(redraw);
    watch.observe(canvas);
    gone.addEventListener("abort", () => {
      watch.disconnect();
      clock.stop();
      renderer?.dispose();
      renderer = undefined;
      flight = undefined;
    });
  }

  function upload() {
    const { value: shown } = map;
    if (renderer && shown?.geometry) {
      renderer.setMap(shown.geometry, shown.pieces);
      if (isSlim) {
        shown.geometry = undefined;
      }
      for (const [path, image] of images) {
        renderer.setPicture(path, image);
      }
      for (const group of groups) {
        renderer.addFigures(group);
      }
      stage?.attach(renderer.context);
    }
  }

  let isRedrawSet = false;
  function redrawSoon() {
    if (!isRedrawSet) {
      isRedrawSet = true;
      setTimeout(() => {
        isRedrawSet = false;
        redraw();
      }, PICTURE_PAUSE);
    }
  }

  function draw(passed: number) {
    const isFlying = flight?.move(passed) === true;
    const played = hasEffects.value ? stage : undefined;
    if (renderer && flight && map.value) {
      const view = flight.look(renderer.resize());
      const seconds = clock.seconds();
      const written = writtenIn(map.value.choices, layers.value);
      renderer.draw({
        view,
        isShown: shows.value,
        light: map.value.light,
        bounds: map.value.bounds,
        grass: grassIn(map.value, layers.value.layer),
        figures: hasFigures.value ? { stands: stands.value, seconds } : undefined,
        effects:
          played &&
          ((isSeen) => played.draw({ view, isSeen, stands: stands.value, seconds, written })),
      });
    }
    return isFlying || played?.isWaiting() === true;
  }

  open(first);

  return {
    status,
    progress,
    id,
    name,
    map,
    layers,
    list,
    canDraw,
    hasFigures,
    hasEffects,
    isMoved,
    saving,
    save,
    attach,
    pick(wanted: string) {
      id.value = wanted;
      open({ layers: {} }).then(writeAddress);
    },
    setLayers(wanted: Partial<Layers>) {
      layers.value = { ...layers.value, ...wanted };
      writeAddress();
      redraw();
    },
    toggleFigures() {
      hasFigures.value = !hasFigures.value;
      fetchFigures(current);
      writeAddress();
      redraw();
    },
    toggleEffects() {
      hasEffects.value = !hasEffects.value;
      fetchEffects(current.signal);
      writeAddress();
      redraw();
    },
    retry: () => open({ layers: layers.value }),
    reset: () => flight?.reset(),
    zoomBy: (factor: number) => flight?.zoomBy(factor),
  };
}

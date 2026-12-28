// The map viewer: which map shows and which version of it, as signals the components read, and the actions
// behind their buttons. It draws only when something changed.
import { batch, computed, signal } from "@preact/signals";
import { type PageExt, patchRoot } from "../../../api";
import { isMissing, startDownloads } from "../../../lib/scene/downloads.ts";
import { offerGlb } from "../../../lib/scene/glb-file.ts";
import { mapOf, type Picks, picksHash, readPicks } from "./address.ts";
import { grassIn, type LoadedMap, loadMap } from "./files.ts";
import { createFlight, type Flight } from "./flight.ts";
import { type Layers, whatShows } from "./layers.ts";
import { loadMaps, type MapList, wordsOf } from "./names.ts";
import { loadPictures } from "./pictures.ts";
import { createMapRenderer, type MapRenderer, type Piece } from "./renderer.ts";
import { makeMapGlb } from "./save.ts";

/** "empty" is a map whose file has nothing to draw */
export type Status = "loading" | "ready" | "empty" | "missing" | "failed";
export type MapViewer = ReturnType<typeof createMapViewer>;

/** hundreds of pictures come in one by one: the map is drawn with the new ones this often, in ms */
const PICTURE_PAUSE = 150;
/** the longest step of the camera, in seconds: a page from the background goes on where it was */
const LONGEST_STEP = 0.1;

export function createMapViewer(ext: PageExt) {
  const patch = ext.route.patch || ext.route.home;
  const root = patchRoot(ext.CD);
  const opened = mapOf(ext.route.prefix, location.search);
  const first = readPicks(location.hash);

  const status = signal<Status>("loading");
  /** how far the map's shape is, 0 to 1 */
  const progress = signal(0);
  const id = signal(first.map ?? opened);
  const map = signal<LoadedMap | undefined>(undefined);
  const layers = signal<Layers>({ layer: 1, pit: 1 });
  /** says which pieces show in them */
  const shows = computed(() =>
    map.value ? whatShows(map.value.choices, map.value.rules, layers.value) : () => false,
  );
  const list = signal<MapList | undefined>(undefined);
  const canDraw = signal(true);
  /** whether the camera has left the view the map opened with */
  const isMoved = signal(false);
  /** how many pictures of the file that is being saved are in */
  const saving = signal<{ done: number; total: number } | undefined>(undefined);

  const entry = computed(() =>
    list.value?.groups.flatMap(({ maps }) => maps).find((candidate) => candidate.id === id.value),
  );
  const name = computed(() => entry.value?.name ?? wordsOf(id.value.split("/")[1]));

  // ---- loading ----

  let load = new AbortController();
  /** settles when the map's pictures are in, as far as they come */
  let pictured: Promise<void> = Promise.resolve();
  ext.signal.addEventListener("abort", () => load.abort(), { once: true });
  const listed = loadMaps(patch, ext.t("howlingAbyss")).then((maps) => {
    list.value = maps;
  }, console.error);

  async function open(picks: Picks) {
    load.abort();
    load = new AbortController();
    const { signal: stopped } = load;
    const downloads = startDownloads(stopped, (share) => {
      progress.value = share;
    });
    batch(() => {
      status.value = "loading";
      progress.value = 0;
    });

    try {
      // the list has the map's size, which the progress counts with
      await listed;
      const loaded = await loadMap(root, id.value, entry.value?.size ?? 0, downloads);
      stopped.throwIfAborted();
      show(loaded, picks);
      const isShown = (piece: Piece) => shows.value(piece);
      pictured = loadPictures(root, loaded, isShown, downloads, (path, image) => {
        if (image) {
          images.set(path, image);
        }
        renderer?.setPicture(path, image);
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
    const pieces = saved.pieces.filter(shows.value);
    const { layers: versions, start } = saved.choices;
    const { layer } = layers.value;
    const version = layer === start.layer ? undefined : versions.find(({ bit }) => bit === layer);
    saving.value = { done: 0, total: 0 };

    try {
      const { file, missing } = await makeMapGlb({
        root,
        name: name.value,
        map: saved,
        pieces,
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

  // ---- drawing ----

  let renderer: MapRenderer | undefined;
  let flight: Flight | undefined;
  let nextFrame = 0;
  let lastTick = 0;
  /** the map's pictures, for a card that comes back empty */
  const images = new Map<string, ImageBitmap>();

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
      upload();
      redraw();
    };
    start();

    // a phone may take the graphics card away from a page in the background
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault(), { signal: gone });
    canvas.addEventListener("webglcontextrestored", start, { signal: gone });
    const watch = new ResizeObserver(redraw);
    watch.observe(canvas);
    gone.addEventListener("abort", () => {
      watch.disconnect();
      cancelAnimationFrame(nextFrame);
      nextFrame = 0;
      renderer?.dispose();
      renderer = undefined;
      flight = undefined;
    });
  }

  function upload() {
    if (renderer && map.value) {
      renderer.setMap(map.value.geometry, map.value.pieces);
      for (const [path, image] of images) {
        renderer.setPicture(path, image);
      }
    }
  }

  function redraw() {
    if (nextFrame === 0) {
      nextFrame = requestAnimationFrame(tick);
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

  function tick(now: number) {
    nextFrame = 0;
    const passed = lastTick > 0 ? Math.min(LONGEST_STEP, (now - lastTick) / 1000) : 1 / 60;
    const isMoving = flight?.move(passed) === true;
    lastTick = isMoving ? now : 0;
    if (renderer && flight && map.value) {
      renderer.draw({
        view: flight.look(renderer.resize()),
        isShown: shows.value,
        light: map.value.light,
        bounds: map.value.bounds,
        grass: grassIn(map.value, layers.value.layer),
      });
    }
    if (isMoving) {
      redraw();
    }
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
    retry: () => open({ layers: layers.value }),
    reset: () => flight?.reset(),
    zoomBy: (factor: number) => flight?.zoomBy(factor),
  };
}

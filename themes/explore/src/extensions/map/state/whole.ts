// Draws a map of League whole, from the game's own files: for the patches and the maps that have no tiles (tiled.ts).
// All of it has to fit on the graphics card at once, which is more than some machines have.
import { isSoftware } from "../../../lib/scene/card.ts";
import { type Downloads, isMissing, startDownloads } from "../../../lib/scene/downloads.ts";
import { offerGlb } from "../../../lib/scene/glb-file.ts";
import { viewFrom } from "../../../lib/scene/view.ts";
import type { Allowance } from "../../../lib/tiles/machines.ts";
import { isLikeSmallPhone } from "../../../lib/viewer/device.ts";
import type { Extras } from "./extras.ts";
import { grassIn, type LoadedMap, loadMap } from "./files.ts";
import { type Layers, whatShows, writtenIn } from "./layers.ts";
import { loadPictures } from "./pictures.ts";
import { createMapRenderer } from "./renderer.ts";
import { makeMapGlb } from "./save.ts";
import type { Host, MapScene, Way } from "./way.ts";

/** hundreds of pictures come in one by one: the map is drawn with the new ones this often, in ms */
const PICTURE_PAUSE = 150;
/** A phone, and a machine without a graphics card, draw whole maps whose shape has up to so many bytes: the arenas of
 *  TFT have less. Their pictures come on top of that, and the shape is there twice for a moment */
const WEAK_LIMIT = 16 << 20;

interface Options {
  /** the patch's folder */
  root: string;
  /** how many bytes the shape of a map has, 0 when nobody knows */
  sizeOf(id: string): Promise<number>;
  isPhone: boolean;
  /** what a machine with this card may show besides the map */
  allowanceFor(isSoftware: boolean): Allowance;
  /** what the visitor has picked */
  layers(): Layers;
  /** the map's clock */
  seconds(): number;
  extras: Extras;
  /** a map is on the card from now on */
  onBegin(): void;
  host: Host;
}

/** undefined for a browser without WebGL 2 */
export function createWholeWay(canvas: HTMLCanvasElement, options: Options): Way | undefined {
  const { root, extras, host } = options;
  const card = createMapRenderer(canvas);
  if (!card) {
    return undefined;
  }
  const renderer = card;
  extras.attach(renderer.context, options.allowanceFor(isSoftware(renderer.context)));
  /** a phone has no room for a second copy of what is on the graphics card: it gets that again when needed */
  const isSlim = isLikeSmallPhone();
  let map: LoadedMap | undefined;
  let downloads: Downloads | undefined;
  /** the map's pictures, for a file of it */
  let images = new Map<string, ImageBitmap>();
  /** settles when they are in, as far as they come */
  let pictured: Promise<void> = Promise.resolve();
  let isRedrawSet = false;

  function redrawSoon() {
    if (!isRedrawSet) {
      isRedrawSet = true;
      setTimeout(() => {
        isRedrawSet = false;
        host.redraw();
      }, PICTURE_PAUSE);
    }
  }

  const showsNow = (loaded: LoadedMap) => whatShows(loaded.choices, loaded.rules, options.layers());

  async function load(id: string, stopped: AbortSignal, isForced: boolean) {
    const size = await options.sizeOf(id);
    stopped.throwIfAborted();
    const isWeak = options.isPhone || isSoftware(renderer.context);
    if (!isForced && isWeak && size > WEAK_LIMIT) {
      host.onTrouble("tooLarge");
      return;
    }
    downloads = startDownloads(stopped, host.onProgress);
    const loaded = await loadMap(root, id, size, downloads);
    stopped.throwIfAborted();
    options.onBegin();
    show(loaded);
    const isEmpty = !loaded.pieces.some(({ material }) => material.picture);
    host.onMap({ id, choices: loaded.choices, ground: loaded.ground, isEmpty });
    host.onStands();
    extras.open(downloads, () => Promise.resolve(loaded));

    pictured = loadPictures(
      root,
      loaded,
      (piece) => showsNow(loaded)(piece),
      downloads,
      (path, image) => {
        renderer.setPicture(path, image);
        if (isSlim) {
          image?.close();
        } else if (image) {
          images.set(path, image);
        }
        redrawSoon();
      },
    );
    await pictured;
  }

  function show(loaded: LoadedMap) {
    if (loaded.geometry) {
      renderer.setMap(loaded.geometry, loaded.pieces);
    }
    if (isSlim) {
      loaded.geometry = undefined;
    }
    map = loaded;
  }

  return {
    open(id, stopped, isForced = false) {
      map = undefined;
      images = new Map();
      extras.clear();
      load(id, stopped, isForced).catch((error) => {
        if (!stopped.aborted) {
          console.error(error);
          host.onTrouble(isMissing(error) ? "missing" : "failed");
        }
      });
    },
    draw({ shot, layers, seconds }: MapScene) {
      if (!map) {
        return false;
      }
      renderer.resize();
      const view = viewFrom(shot);
      const moment = { view, seconds, written: writtenIn(map.choices, layers) };
      renderer.draw({
        view,
        isShown: showsNow(map),
        light: map.light,
        bounds: map.bounds,
        grass: grassIn(map, layers.layer),
        drawFigures: () => extras.drawFigures(moment),
        drawEffects: () => extras.drawEffects(moment),
      });
      return extras.isWaiting();
    },
    async save(name, onProgress) {
      const saved = map;
      if (!saved || !downloads) {
        return 0;
      }
      const layers = options.layers();
      const seconds = options.seconds();
      const isShown = showsNow(saved);
      const figures = await extras.standing();
      const { geometry, pieces } = saved.geometry
        ? saved
        : await loadMap(root, saved.id, await options.sizeOf(saved.id), downloads);
      downloads.signal.throwIfAborted();
      if (!geometry) {
        return 0;
      }
      const { file, missing } = await makeMapGlb({
        root,
        name,
        map: saved,
        geometry,
        pieces: pieces.filter(isShown),
        figures,
        seconds,
        layer: layers.layer,
        images,
        pictured,
        onProgress,
        signal: downloads.signal,
      });

      const { layers: versions, start } = saved.choices;
      const version = versions.find(({ bit }) => bit === layers.layer && bit !== start.layer);
      offerGlb(file, [saved.id.replace("/", "_"), version?.text].filter(Boolean).join("_"));
      return missing;
    },
    dispose: () => renderer.dispose(),
  };
}

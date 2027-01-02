// The map viewer: which map shows and which version of it, as signals the components read, and the actions
// behind their buttons. A map is drawn from its tiles (tiled.ts), or whole where it has none (whole.ts). It draws
// only when something changed (clock.ts).
import { batch, computed, signal } from "@preact/signals";
import type { StageOptions, ViewHost } from "../../../lib/embed-view.ts";
import { pageAddress } from "../../../lib/page-address.ts";
import { viewFrom } from "../../../lib/scene/view.ts";
import { createSheetSwitch } from "../../../lib/sheet-switch.ts";
import { FLOOR, machineFor, SMALL, TILE_GUARD } from "../../../lib/tiles/machines.ts";
import { isLikePhone, isLikeSmallPhone } from "../../../lib/viewer/device.ts";
import { createGuard, tabStore, watchStage } from "../../../lib/viewer/guard.ts";
import { askedIn, hasPicks, type Picks, picksHash, readPicks } from "./address.ts";
import { createClock } from "./clock.ts";
import { createExtras } from "./extras.ts";
import { tilesIn } from "./files.ts";
import { createFlight, type Flight } from "./flight.ts";
import { type Instead, whatElse } from "./instead.ts";
import type { Layers } from "./layers.ts";
import { createListSheet } from "./list-sheet.ts";
import { firstMapIn, loadMaps, type MapList, wordsOf } from "./names.ts";
import { createPin, type Mark } from "./pin.ts";
import { loadPlaces, type Place, rankOfPlace } from "./places.ts";
import { finishedFile } from "./saved.ts";
import { createTiledWay } from "./tiled.ts";
import type { Host, MapFacts, Way } from "./way.ts";
import { createKeeper } from "./weight.ts";
import { createWholeWay } from "./whole.ts";
import { createLabels, type Named } from "./world/labels.ts";

/** "empty" is a map whose file has nothing to draw, and "tooLarge" one that this machine cannot hold */
export type Status = "loading" | "ready" | "none" | "empty" | "missing" | "failed" | "tooLarge";
export type MapViewer = ReturnType<typeof createMapViewer>;

/** a place's name over the map */
interface PlaceName extends Named {
  place: Place;
}

export function createMapViewer(
  ext: ViewHost,
  { address = pageAddress, isClear = false, isAlone = false, isSmall = false }: StageOptions = {},
) {
  const patch = ext.route.patch || ext.route.home;
  const root = `/${patch}/`;
  const { search, hash } = address.now();
  const asked = askedIn(ext.route.prefix, search);
  /** the map of the address without its hash. The list says which one that is where only a folder is named */
  let opened = asked.map;
  const first = readPicks(hash);
  const isPhone = isLikePhone();
  /** what remembers over a crash how much was on the stage, for each way of drawing */
  const guard = createGuard(tabStore(), TILE_GUARD);
  const keeper = createKeeper(tabStore(), isLikeSmallPhone());

  const status = signal<Status>("loading");
  /** how far the map's shape is, 0 to 1 */
  const progress = signal(0);
  const id = signal(first.map ?? opened ?? "");
  /** how the map is drawn. The two need a canvas of their own each */
  const drawnAs = signal<"tiled" | "whole">("tiled");
  const map = signal<MapFacts | undefined>(undefined);
  const layers = signal<Layers>({ layer: 1, pit: 1 });
  const list = signal<MapList | undefined>(undefined);
  /** what this machine may show besides the map */
  const allowance = signal(
    (guard.level() > 0 ? FLOOR : machineFor({ isSoftware: false, isPhone })).allowance,
  );
  /** whether what stands on the map shows: turrets, monsters, animals */
  const wantsFigures = signal(!first.isBare);
  const hasFigures = computed(() => wantsFigures.value && allowance.value.triangles > 0);
  /** whether its effects play: fires, waterfalls, glows. The machine says so until the visitor does */
  const wantsEffects = signal(first.isPlain ? false : undefined);
  const hasEffects = computed(
    () => (wantsEffects.value ?? allowance.value.playsEffects) && allowance.value.effects > 0,
  );
  /** where one can fly to on this map */
  const places = signal<Place[]>([]);
  /** what has a mark over it: a place somebody flew to, or the position in the address */
  const mark = signal<Mark | undefined>(first.mark && { id: "", name: "", ...first.mark });
  const pin = createPin();
  /** whether the names of the places stand over the map */
  const hasNames = signal(first.hasNames === true);
  const labels = createLabels<PlaceName>(({ place }) => rankOfPlace(place));
  /** the one with a mark has its name there */
  const names = computed((): PlaceName[] =>
    hasNames.value && status.value === "ready"
      ? places.value
          .filter((place) => place.id !== mark.value?.id)
          .map((place) => ({
            name: place.name,
            lang: place.lang,
            position: [place.x, place.y, place.z],
            place,
          }))
      : [],
  );
  const canDraw = signal(true);
  /** what there is for a machine that cannot hold the map, once that is so */
  const instead = signal<Instead | undefined>(undefined);
  /** whether the camera has left the view the map opened with */
  const isMoved = signal(false);
  /** how many pictures of the file that is being saved are in */
  const saving = signal<{ done: number; total: number } | undefined>(undefined);

  const entry = computed(() =>
    list.value?.groups.flatMap(({ maps }) => maps).find((candidate) => candidate.id === id.value),
  );
  const name = computed(() => entry.value?.name ?? wordsOf(id.value.split("/")[1] ?? ""));
  /** the finished .glb of what shows; undefined where this page has to make it */
  const fileUrl = computed(() =>
    map.value && drawnAs.value === "tiled"
      ? finishedFile(root, map.value, { layers: layers.value, hasFigures: hasFigures.value })
      : undefined,
  );

  // ---- loading ----

  /** what is on the stage, or on its way there */
  let picks: Picks = first;
  let load = new AbortController();
  /** the maps that have tiles in this patch, once one has none */
  let tiled: Promise<Set<string>> | undefined;
  ext.signal.addEventListener("abort", () => load.abort(), { once: true });
  let listed: Promise<void> | undefined;

  function wantList() {
    listed ??= loadMaps(patch, ext.t("howlingAbyss")).then((maps) => {
      opened ??= firstMapIn(maps, asked.folder);
      batch(() => {
        list.value = maps;
        id.value ||= opened ?? "";
      });
    }, console.error);
    return listed;
  }

  if (!isAlone) {
    wantList();
  }

  const host: Host = {
    onProgress(share) {
      progress.value = share;
    },
    onMap(facts) {
      const { layers: versions, pits, start } = facts.choices;
      const { layer, pit } = picks.layers;
      const isThere = (options: { bit: number }[], wanted: number | undefined) =>
        options.some(({ bit }) => bit === wanted);
      batch(() => {
        map.value = facts;
        layers.value = {
          layer: isThere(versions, layer) ? (layer ?? 1) : start.layer,
          pit: isThere(pits, pit) ? (pit ?? 1) : start.pit,
        };
      });
      flight?.land(facts.ground, picks.stand);
      isMoved.value = flight?.stand() !== undefined;
    },
    onStands() {
      status.value = map.value?.isEmpty ? "empty" : "ready";
      writeAddress();
      redraw();
      // a stage that is alone needs them only for what lies over it
      if (!isAlone || hasNames.value || mark.value) {
        fetchPlaces();
      }
    },
    onTrouble(trouble) {
      if (trouble === "untiled" && isSmall) {
        // whole it is far too much for that
        status.value = "missing";
      } else if (trouble === "untiled") {
        // the other way has a canvas of its own: `attach` goes on with that
        tiled ??= tilesIn(root);
        drawnAs.value = "whole";
      } else if (trouble === "tooLarge") {
        sayTooLarge();
      } else {
        status.value = trouble;
      }
    },
    redraw: () => redraw(),
  };

  /** the map needs nothing of them, so they come after it */
  async function fetchPlaces() {
    if (places.value.length > 0) {
      return;
    }
    const wanted = id.value;
    const found = await loadPlaces(root, wanted, ext.t);
    if (id.value !== wanted || ext.signal.aborted) {
      return;
    }
    batch(() => {
      places.value = found;
      // the address may be a link to one of them
      const { value: marked } = mark;
      mark.value = (marked && found.find((place) => isAt(place, marked))) ?? marked;
    });
  }

  /** says so once it is known what there is instead */
  async function sayTooLarge() {
    const { signal: stopped } = load;
    const found = await whatElse(root, id.value);
    if (!stopped.aborted) {
      batch(() => {
        instead.value = found;
        status.value = "tooLarge";
      });
    }
  }

  function open(wanted: Picks, isForced = false) {
    picks = wanted;
    load.abort();
    load = new AbortController();
    const { signal: stopped } = load;
    batch(() => {
      status.value = "loading";
      progress.value = 0;
    });
    const begin = () => {
      if (stopped.aborted) {
        return;
      }

      if (id.value) {
        way?.open(id.value, stopped, isForced);
      } else {
        status.value = whyNone(list.value);
      }
    };
    if (id.value) {
      begin();
    } else {
      wantList().then(begin);
    }
  }

  /** the same map from where the camera is now */
  const again = (): Picks => ({
    layers: map.value ? layers.value : picks.layers,
    stand: map.value ? flight?.stand() : picks.stand,
  });

  function writeAddress() {
    if (!map.value) {
      return;
    }
    const { start } = map.value.choices;
    const { layer, pit } = layers.value;
    const picked = picksHash({
      map: id.value === opened ? undefined : id.value,
      layers: {
        layer: layer === start.layer ? undefined : layer,
        pit: pit === start.pit ? undefined : pit,
      },
      stand: flight?.stand(),
      mark: mark.value,
      isBare: !wantsFigures.value,
      isPlain: wantsEffects.value === false,
      hasNames: hasNames.value,
    });
    const { pathname, search } = address.now();
    address.write(picked || pathname + search);
  }

  /** a stage that is alone has no sheets, and no part in the history of the page */
  const pageEnded = isAlone ? AbortSignal.abort() : ext.signal;
  const lists = createListSheet(pageEnded);
  // another spot of a map that somebody puts into the address of this tab is an entry of its own, which has no state
  window.addEventListener(
    "popstate",
    () => {
      if (!lists.isClosing() && window.history.state === null && hasPicks(pageAddress.now().hash)) {
        location.reload();
      }
    },
    { signal: pageEnded },
  );

  /** hands the visitor what shows now as a .glb that this page makes */
  async function save() {
    if (!way?.save || saving.value) {
      return;
    }
    const { signal: stopped } = load;
    saving.value = { done: 0, total: 0 };
    try {
      const missing = await way.save(name.value, (done, total) => {
        saving.value = { done, total };
      });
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

  let stage: HTMLCanvasElement | undefined;
  let way: Way | undefined;
  let flight: Flight | undefined;
  /** a small screen gets tired of it, and some visitors do too */
  const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isStill = isCalm || isPhone;
  const extras = createExtras(
    root,
    () => ({
      layers: layers.value,
      hasFigures: hasFigures.value,
      hasEffects: hasEffects.value,
    }),
    () => redraw(),
  );
  const clock = createClock({
    draw,
    isLively: () => !isStill && extras.isLively(),
    ease: extras.ease,
  });
  const { redraw } = clock;

  /** what the machine can do, once its card is known. After a crash it gets as little as there is */
  function machineWith(isSoftware: boolean, isTrusted: boolean) {
    const most = isSmall ? SMALL : machineFor({ isSoftware, isPhone });
    const machine = isTrusted ? most : FLOOR;
    allowance.value = machine.allowance;
    return machine;
  }

  const startWay = (canvas: HTMLCanvasElement) =>
    drawnAs.value === "tiled"
      ? createTiledWay(canvas, {
          root,
          machineFor: ({ isSoftware }) => machineWith(isSoftware, guard.level() === 0),
          look: { isSmooth: !isPhone && guard.level() === 0, isClear },
          extras,
          host,
        })
      : createWholeWay(canvas, {
          root,
          async sizeOf(wanted) {
            // the list has the size of its shape, which the progress counts with
            await wantList();
            const all = list.value?.groups.flatMap(({ maps }) => maps) ?? [];
            return all.find((candidate) => candidate.id === wanted)?.size ?? 0;
          },
          isPhone,
          allowanceFor: (isSoftware) =>
            machineWith(isSoftware, keeper.weight().hasExtras).allowance,
          layers: () => layers.value,
          seconds: clock.seconds,
          onBegin: keeper.begin,
          extras,
          host,
        });

  /** draws on the canvas until `gone`. Every way of drawing gets a new one */
  function attach(canvas: HTMLCanvasElement, gone: AbortSignal) {
    const isTiled = drawnAs.value === "tiled";
    const watcher = isTiled ? guard : keeper;
    const onRest = () => {
      isMoved.value = flight?.stand() !== undefined;
      writeAddress();
    };
    stage = canvas;
    flight = createFlight(canvas, { redraw, onRest, signal: gone });
    const start = () => {
      way = startWay(canvas);
      canDraw.value = way !== undefined;
      if (watcher.isTooMuch()) {
        if (isTiled) {
          status.value = "failed";
        } else {
          sayTooLarge();
        }
        return;
      }
      if (isTiled) {
        guard.begin();
      }
      open(again());
    };
    start();

    const isOpen = () => map.value !== undefined;
    watchStage(canvas, { keeper: watcher, isOpen, onRestored: start, signal: gone });
    const watch = new ResizeObserver(redraw);
    watch.observe(canvas);
    gone.addEventListener("abort", () => {
      watch.disconnect();
      clock.stop();
      load.abort();
      // the next canvas begins where this one ends
      picks = again();
      map.value = undefined;
      extras.clear();
      way?.dispose();
      way = undefined;
      flight = undefined;
      stage = undefined;
    });
  }

  function draw(passed: number) {
    const isFlying = flight?.move(passed) === true;
    if (!way || !flight || !stage || !map.value) {
      return isFlying;
    }
    const shot = flight.shot(stage.clientWidth / Math.max(1, stage.clientHeight));
    const { viewProjection } = viewFrom(shot);
    pin.place(viewProjection, mark.value, map.value.ground.height);
    labels.place(viewProjection, names.value);
    const goesOn = way.draw({
      shot,
      layers: layers.value,
      seconds: clock.seconds(),
    });
    return isFlying || goesOn;
  }

  async function pick(wanted: string) {
    batch(() => {
      id.value = wanted;
      map.value = undefined;
      places.value = [];
      mark.value = undefined;
    });
    picks = { layers: {} };
    // where the last map had no tiles this one may have some
    const isTiled = !tiled || (await tiled).has(wanted);
    if (id.value !== wanted) {
      return;
    }
    if (isTiled === (drawnAs.value === "tiled")) {
      open(picks);
    } else {
      load.abort();
      status.value = "loading";
      drawnAs.value = isTiled ? "tiled" : "whole";
    }
  }

  /** The address asks for another map of the folder. For none of them the one that shows stays */
  function follow() {
    opened = askedIn(ext.route.prefix, address.now().search).map;
    if (opened && opened !== id.value) {
      pick(opened);
    } else {
      writeAddress();
    }
  }

  /** nothing is drawn or fetched while nobody looks */
  function rest(isOutOfSight: boolean) {
    clock.rest(isOutOfSight);
    if (isOutOfSight) {
      way?.rest?.();
    }
  }

  return {
    lists,
    /** what shows on the stage */
    options: createSheetSwitch("options", pageEnded, writeAddress),
    status,
    progress,
    id,
    name,
    map,
    drawnAs,
    layers,
    list,
    entry,
    canDraw,
    instead,
    allowance,
    hasFigures,
    hasEffects,
    isMoved,
    saving,
    save,
    fileUrl,
    attach,
    places,
    mark,
    pin,
    hasNames,
    names,
    labels,
    redraw,
    /** flies to a place and puts the mark over it */
    flyTo(place: Place) {
      mark.value = place;
      flight?.flyTo(place);
      // on a phone the list is under the stage
      if (!isAlone) {
        stage?.parentElement?.scrollIntoView({
          block: "nearest",
          behavior: isCalm ? "auto" : "smooth",
        });
      }
    },
    pick,
    follow,
    rest,
    setLayers(wanted: Partial<Layers>) {
      layers.value = { ...layers.value, ...wanted };
      extras.refresh();
      writeAddress();
      redraw();
    },
    toggleFigures() {
      wantsFigures.value = !wantsFigures.value;
      extras.refresh();
      writeAddress();
      redraw();
    },
    toggleNames() {
      hasNames.value = !hasNames.value;
      writeAddress();
    },
    toggleEffects() {
      wantsEffects.value = !hasEffects.value;
      extras.refresh();
      writeAddress();
      redraw();
    },
    /** tries the map once more, however large it is */
    retry: () => open(again(), true),
    reset: () => flight?.reset(),
    zoomBy: (factor: number) => flight?.zoomBy(factor),
    turnBy: (angle: number) => status.value === "ready" && flight?.turnBy(angle) === true,
  };
}

/** positions in an address are whole numbers */
const isAt = (one: { x: number; z: number }, other: { x: number; z: number }) =>
  Math.abs(one.x - other.x) < 1 && Math.abs(one.z - other.z) < 1;

/** why there is no map to open: the patch has none at all, only not in the folder of the page, or nobody knows */
function whyNone(maps: MapList | undefined): Status {
  if (!maps) {
    return "failed";
  }
  return maps.groups.length > 0 ? "missing" : "none";
}

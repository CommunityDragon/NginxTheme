// A manifest compiled into what core and the runtime read (Entry): its start and prefetch
// conditions, spelled out from its contributions (a view, places, triggers) and its own `start`,
// and each place's order. The build compiles the built-in manifests (tooling/extensions/
// manifests.ts, into the virtual:cd-extensions module); the runtime compiles a run-time one
// (window.CDE, runtime.ts). Plain code, so the build's tooling imports it too.
import type {
  Command,
  FileAction,
  Manifest,
  Place,
  PlaceUse,
  PublicWhen,
  Setting,
  Start,
  TriggerName,
} from "../../api/types.ts";
import { PLACES, TRIGGERS } from "./tables.ts";

/** One compiled condition: every field given must hold; a list holds when any one of its
 *  conditions does. Without an interaction field (or `hook`) it is decided once, when core
 *  starts */
export interface Condition extends PublicWhen {
  /** <html> has this class */
  html?: string;
  /** an element matching this selector is in the page */
  exists?: string;
  /** "now" (default) right after core, "idle" in an idle callback */
  at?: "now" | "idle";
  /** wait this long first, ms */
  after?: number;
  /** another extension emitted this hook */
  hook?: string;
  /** a press (pointerdown, Enter or Space, click) on an element matching the selector: the click is
   *  held until the extension is active and then replayed on the element. With `run`, every click
   *  runs that command instead and the trigger stays */
  press?: string;
  /** the pointer over an element matching the selector */
  hover?: string;
  /** focus inside an element matching the selector */
  focus?: string;
  /** with `press`: the command every click runs */
  run?: string;
}

/** a place an extension uses: its order among the place's boxes (low first) and its box */
export interface PlaceEntry {
  order: number;
  class?: string;
  id?: string;
  tag?: keyof HTMLElementTagNameMap;
}

/** an extension as core and the runtime read it */
export interface Entry {
  name: string;
  description: string;
  default?: boolean;
  required?: boolean;
  page?: true;
  api?: 1;
  /** English message when its code can't load for a press or command (`<id>.loadFail`) */
  loadFail?: string;
  /** when to start it; [] means only when something asks for it (a hook, a command, a service) */
  activate: Condition[];
  /** when to fetch its code without running it */
  prefetch?: Condition[];
  places?: Partial<Record<Place, PlaceEntry>>;
  triggers?: Partial<Record<TriggerName, true | { run: string }>>;
  view?: true | string[];
  commands?: Record<string, Command>;
  settings?: Record<string, Setting>;
  fileActions?: FileAction[];
  reserve?: string[];
  provides?: string[];
}

/** Compiles manifests that are added together (all the built-in ones, or one run-time one): a
 *  place's order may name the other extensions of the place, these or those `known` already */
export function compile(
  manifests: Record<string, Manifest>,
  known: Record<string, Entry> = {},
): Record<string, Entry> {
  const entries: Record<string, Entry> = {};
  for (const id in manifests) {
    entries[id] = entry(id, manifests[id]);
  }
  for (const id in manifests) {
    const places = manifests[id].contributes?.places || {};
    for (const place of Object.keys(places) as Place[]) {
      const placeEntry = entries[id].places?.[place];
      if (placeEntry) {
        placeEntry.order = orderOf(place, id, manifests, known, []);
      }
    }
  }
  return entries;
}

function entry(id: string, manifest: Manifest): Entry {
  const contributes = manifest.contributes || {};
  const { activate, prefetch } = conditions(id, manifest);
  const result: Entry = {
    name: manifest.name,
    description: manifest.description,
    default: manifest.default,
    required: manifest.required,
    page: manifest.page,
    api: manifest.api,
    activate,
    prefetch: prefetch.length ? prefetch : undefined,
    places: placeEntries(contributes.places),
    triggers: contributes.triggers,
    view: contributes.view,
    commands: contributes.commands,
    settings: contributes.settings,
    fileActions: contributes.fileActions,
    reserve: contributes.reserve,
    provides: contributes.provides,
  };
  return withoutUndefined(result);
}

/** the start and prefetch conditions: the triggers' first, then the manifest's own starts, or else
 *  the view's, or else the places' */
function conditions(id: string, manifest: Manifest) {
  const contributes = manifest.contributes || {};
  const activate: Condition[] = [];
  const prefetch: Condition[] = [];

  for (const [name, use] of Object.entries(contributes.triggers || {})) {
    const spec = TRIGGERS[name as TriggerName];
    if (!spec) {
      continue;
    }
    activate.push(withoutUndefined({ press: spec.at, run: use === true ? undefined : use.run }));
    for (const field of ["hover", "focus"] as const) {
      if (spec[field]) {
        (spec[field] === "start" ? activate : prefetch).push({ [field]: spec.at });
      }
    }
  }

  if (manifest.start !== undefined) {
    activate.push(...list(manifest.start).map(condition));
  } else if (contributes.view) {
    const views = viewsOf(id, contributes.view);
    activate.push({ view: views.length === 1 ? views[0] : views });
  } else {
    activate.push(...placeStarts(contributes.places));
  }
  prefetch.push(...list(manifest.prefetch).map(condition));
  return { activate, prefetch };
}

/** the names of the views an extension renders: its own id, unless its manifest names them */
export const viewsOf = (id: string, view: true | string[] | undefined): string[] =>
  view === true ? [id] : (view ?? []);

/** the starts of the places it uses, each once */
function placeStarts(places: Partial<Record<Place, true | PlaceUse>> | undefined) {
  const seen = new Set<string>();
  const starts: Condition[] = [];
  for (const place of Object.keys(places || {}) as Place[]) {
    for (const start of PLACES[place]?.start || []) {
      const each = condition(start);
      const key = JSON.stringify(each);
      if (!seen.has(key)) {
        seen.add(key);
        starts.push(each);
      }
    }
  }
  return starts;
}

/** a Start as a condition */
function condition(start: Start): Condition {
  return withoutUndefined({ ...start.when, at: start.at, after: start.after, hook: start.on });
}

function placeEntries(places: Partial<Record<Place, true | PlaceUse>> | undefined) {
  if (!places) {
    return undefined;
  }
  const entries: Partial<Record<Place, PlaceEntry>> = {};
  for (const [place, use] of Object.entries(places) as [Place, true | PlaceUse][]) {
    entries[place] =
      use === true
        ? { order: 0 }
        : withoutUndefined({ order: 0, class: use.class, id: use.id, tag: use.tag });
  }
  return entries;
}

/** where a place's `stage: "first"` and `"last"` boxes go, around the unordered ones (0) */
const STAGE_ORDERS = { first: -1000, last: 1000 } as const;

/**
 * A place's order for one extension: after the extensions it names in `after` (the highest of
 * their orders + 0.5), before those in `before` (the lowest - 0.5), between them with both; else
 * -1000 for stage "first", 1000 for "last", 0 without any (boxes of the same order go in the
 * order they came). Names of extensions that don't use the place are ignored. A cycle throws.
 */
function orderOf(
  place: Place,
  id: string,
  manifests: Record<string, Manifest>,
  known: Record<string, Entry>,
  path: string[],
): number {
  const knownOrder = known[id]?.places?.[place]?.order;
  if (knownOrder !== undefined && !manifests[id]) {
    return knownOrder;
  }
  if (path.includes(id)) {
    throw new Error(`place ${place}: an order cycle, ${[...path, id].join(" -> ")}`);
  }

  const use = manifests[id]?.contributes?.places?.[place];
  if (!use || use === true) {
    return 0;
  }
  const usesPlace = (other: string) =>
    other !== id &&
    (manifests[other]?.contributes?.places?.[place] !== undefined ||
      known[other]?.places?.[place] !== undefined);
  const ordersOf = (names: string | string[] | undefined) =>
    list(names)
      .filter(usesPlace)
      .map((other) => orderOf(place, other, manifests, known, [...path, id]));

  const after = ordersOf(use.after);
  const before = ordersOf(use.before);
  if (after.length && before.length) {
    return (Math.max(...after) + Math.min(...before)) / 2;
  }
  if (after.length) {
    return Math.max(...after) + 0.5;
  }
  if (before.length) {
    return Math.min(...before) - 0.5;
  }
  return use.stage ? STAGE_ORDERS[use.stage] : 0;
}

function list<T>(value: T | T[] | undefined): T[] {
  return value === undefined ? [] : ([] as T[]).concat(value);
}

function withoutUndefined<T extends object>(value: T): T {
  for (const key of Object.keys(value) as (keyof T)[]) {
    if (value[key] === undefined) {
      delete value[key];
    }
  }
  return value;
}

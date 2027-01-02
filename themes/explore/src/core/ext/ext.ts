// An extension's ext (api/types.ts PageExt; runtime chunk only): its settings, storage, hooks,
// services and commands, scoped to its id, and its places (places.ts, ext.page). What it
// subscribes, provides or puts in places goes when its abortController aborts.
import { type Signal, signal } from "@preact/signals-core";
import type { PageExt } from "../../api/types";
import type { Translate } from "../../lib/dict";
import type { Route } from "../route";
import { addEntry, emit, hooks, provide, use } from "./hooks";
import { placesApi } from "./places";
import {
  coreHost,
  entryOf,
  extensionRows,
  extensionsVersion,
  listExtensions,
  parseJson,
  setEnabled,
} from "./registry";

/** what started it: a trigger's element, or for one of its pages, or a preview of one, where that is */
interface StartedBy {
  element?: Element;
  page?: Route;
  preview?: Route;
}

/** the ext for extension `id`; `t` its own strings */
export function makeExt(
  id: string,
  { element, page, preview }: StartedBy,
  abortController: AbortController,
  t: Translate,
): PageExt {
  const host = coreHost();
  const { CD } = host;
  const abortSignal = abortController.signal;
  const ownPart = preview ? "preview" : "always";
  const part = page ? "page" : ownPart;

  /** runs the callback when the extension turns off (at once when it is off already: an await
   *  that came back late) */
  const onAbort = (callback: () => void) => {
    if (abortSignal.aborted) {
      callback();
    } else {
      abortSignal.addEventListener("abort", callback);
    }
  };

  return {
    id,
    CD,
    route: page ?? preview ?? host.route,
    element,
    toast: host.toast,
    t,
    settings: settingsApi(id),
    storage: {
      get: (key) => CD.getStored(`cd.x.${id}.${key}`),
      set: (key, value) => CD.setStored(`cd.x.${id}.${key}`, value),
    },
    signal: abortSignal,
    run: (command, e) => coreHost().run(command, e),
    emit,
    on: (name, handler) => {
      const unsubscribe = addEntry(hooks, name, [id, handler]);
      onAbort(unsubscribe);
      return unsubscribe;
    },
    provide: (service, value) => onAbort(provide(id, service, value)),
    use,
    extensions: { list: listExtensions, set: setEnabled, version: extensionsVersion },
    contributions: enabledActions as PageExt["contributions"],
    navigate: host.navigate,
    fetch: (...args) => fetch(...args),
    page: {
      ...placesApi({ id, entry: entryOf(id), part, signal: abortSignal }),
      preview: host.preview,
    },
  };
}

/** ext.settings: one signal per setting, made on first use */
function settingsApi(id: string): PageExt["settings"] {
  const settingSignals: Record<string, Signal> = {};
  const settingSignal = <T>(key: string) => {
    settingSignals[key] ??= savedSignal(id, key);
    return settingSignals[key] as Signal<T>;
  };
  return {
    get: (key) => settingSignal(key).value as never,
    set: (key, value) => {
      settingSignal(key).value = value;
    },
    signal: settingSignal,
  };
}

/** a setting's signal: its saved value or its default; each change after that is saved */
function savedSignal(id: string, key: string): Signal {
  const saved = storedSettings(id)[key];
  const valueSignal = signal(saved === undefined ? defaultOf(id, key) : saved);
  let isFirst = true;
  valueSignal.subscribe((value) => {
    if (isFirst) {
      isFirst = false;
      return;
    }
    saveSetting(id, key, value);
  });
  return valueSignal;
}

/**
 * An extension's settings are saved together as one JSON object, cd.xs.<id>, holding only those
 * that differ from the default.
 */
function saveSetting(id: string, key: string, value: unknown) {
  const stored = storedSettings(id);
  if (value === defaultOf(id, key)) {
    delete stored[key];
  } else {
    stored[key] = value;
  }
  const hasAny = Object.keys(stored).length > 0;
  coreHost().CD.setStored(settingsKey(id), hasAny ? JSON.stringify(stored) : null);
}

function storedSettings(id: string) {
  return parseJson<Record<string, unknown>>(coreHost().CD.getStored(settingsKey(id)), {});
}

function settingsKey(id: string) {
  return `cd.xs.${id}`;
}

function defaultOf(id: string, key: string) {
  return entryOf(id)?.settings?.[key]?.default;
}

/** every enabled extension's file or folder actions, each marked with its extension */
function enabledActions(kind: "fileActions" | "folderActions") {
  const { CD } = coreHost();
  return Object.entries(extensionRows())
    .filter(([extensionId]) => !CD.disabledExtensions[extensionId])
    .flatMap(([extensionId, row]) =>
      (row[kind] || []).map((action) => ({ ...action, ext: extensionId })),
    );
}

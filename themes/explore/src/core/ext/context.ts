// An extension's ctx (api.ts Ctx; runtime chunk only): its settings, storage, commands and hooks,
// scoped to its id, and its places (places.ts); its hooks, providers and what it put in places go
// when its abortController aborts.
import { type Signal, signal } from "@preact/signals-core";
import type { Ctx, Listed } from "./api";
import { addEntry, ask, emit, hooks, providers } from "./hooks";
import { placesApi } from "./places";
import {
  commandOwner,
  coreHost,
  extensionRows,
  extensionsVersion,
  listExtensions,
  manifestOf,
  parseJson,
  setEnabled,
} from "./registry";

/** the ctx for extension `id`; `el` is what activated it, for a trigger */
export function makeContext(
  id: string,
  element: Element | undefined,
  abortController: AbortController,
): Ctx {
  const host = coreHost();
  const CD = host.CD;
  return {
    id,
    CD,
    route: host.route,
    el: element,
    toast: host.toast,
    t: (key, english, values) => {
      const text = CD.t(key, english);
      return values ? CD.format(text, values) : text;
    },
    hooks: hookApi(id, abortController.signal),
    commands: commandApi(id, abortController.signal),
    settings: settingsApi(id),
    storage: {
      get: (key) => CD.getStored(`cd.x.${id}.${key}`),
      set: (key, value) => CD.setStored(`cd.x.${id}.${key}`, value),
    },
    fetch: (...args) => fetch(...args),
    navigate: (url) => location.assign(url),
    contributions: (kind) => enabledContributions(kind) as never,
    extensions: { list: listExtensions, set: setEnabled, version: extensionsVersion },
    signal: abortController.signal,
    ...placesApi({
      id,
      manifest: manifestOf(id),
      view: host.route.view,
      signal: abortController.signal,
    }),
  };
}

/** ctx.hooks: what it subscribes or provides goes when the extension's signal aborts (at once
 *  when it is off already: an await that came back late) */
function hookApi(id: string, abortSignal: AbortSignal): Ctx["hooks"] {
  const onAbort = (callback: () => void) => {
    if (abortSignal.aborted) {
      callback();
    } else {
      abortSignal.addEventListener("abort", callback);
    }
  };
  return {
    on: (name, handler) => {
      const unsubscribe = addEntry(hooks, name, [id, handler]);
      onAbort(unsubscribe);
      return unsubscribe;
    },
    emit,
    provide: (name, provider) => onAbort(addEntry(providers, name, [id, provider])),
    ask,
  };
}

/** ctx.commands: none registered once the extension is off */
function commandApi(id: string, abortSignal: AbortSignal): Ctx["commands"] {
  return {
    register: (command, handler) => {
      if (abortSignal.aborted) {
        return;
      }
      commandOwner[command] = id;
      coreHost().registeredCommands[command] = handler;
    },
    run: (command, e) => coreHost().run(command, e),
  };
}

/** ctx.settings: one signal per setting, made on first use */
function settingsApi(id: string): Ctx["settings"] {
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
  const settings = extensionRows()[id]?.contributes?.settings;
  return settings?.find((setting) => setting.key === key)?.default;
}

/** every enabled extension's contributions of one kind, each marked with its extension */
function enabledContributions(kind: keyof Listed) {
  const { CD } = coreHost();
  return Object.entries(extensionRows())
    .filter(([extensionId]) => !CD.disabledExtensions[extensionId])
    .flatMap(([extensionId, row]) =>
      ((row.contributes[kind] || []) as object[]).map((item) => ({ ...item, ext: extensionId })),
    );
}

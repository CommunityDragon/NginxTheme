// An extension's ctx (api.ts Ctx; runtime chunk only): its settings, storage, commands and hooks,
// scoped to its id; its hooks and providers go when its abortController aborts.
import { type Signal, signal } from "@preact/signals-core";
import type { Ctx } from "./api";
import { addEntry, ask, emit, hooks, providers } from "./hooks";
import {
  commandOwner,
  coreHost,
  extensionRows,
  extensionsVersion,
  listExtensions,
  parseJson,
  setEnabled,
} from "./registry";

/** the ctx for extension `id`; `el` is what activated it, for a trigger */
export function makeContext(
  id: string,
  element: Element | undefined,
  abortController: AbortController,
): Ctx {
  const { CD } = coreHost;
  const ownContributions = () => extensionRows()[id]?.contributes;
  // its settings, saved together as one JSON object (only those that differ from the default)
  const settingsKey = `cd.xs.${id}`;
  const settingSignals: Record<string, Signal> = {};
  const defaultOf = (key: string) =>
    ownContributions()?.settings?.find((setting) => setting.key === key)?.default;
  const settingSignal = <T>(key: string) => {
    let valueSignal = settingSignals[key];
    if (!valueSignal) {
      const saved = parseJson<Record<string, unknown>>(CD.getStored(settingsKey), {})[key];
      valueSignal = settingSignals[key] = signal(saved === undefined ? defaultOf(key) : saved);
      let isFirst = 1;
      valueSignal.subscribe((value) => {
        if (isFirst) {
          isFirst = 0;
          return;
        }
        const stored = parseJson<Record<string, unknown>>(CD.getStored(settingsKey), {});
        if (value === defaultOf(key)) delete stored[key];
        else stored[key] = value;
        CD.setStored(settingsKey, Object.keys(stored).length ? JSON.stringify(stored) : null);
      });
    }
    return valueSignal as Signal<T>;
  };
  const onAbort = (callback: () => void) =>
    abortController.signal.addEventListener("abort", callback);
  return {
    id,
    CD,
    route: coreHost.route,
    el: element,
    toast: coreHost.toast,
    t: (key, english, values) => {
      const text = CD.t(key, english);
      return values ? CD.format(text, values) : text;
    },
    hooks: {
      on: (name, handler) => {
        const unsubscribe = addEntry(hooks, name, [id, handler]);
        onAbort(unsubscribe);
        return unsubscribe;
      },
      emit,
      provide: (name, provider) => onAbort(addEntry(providers, name, [id, provider])),
      ask,
    },
    commands: {
      register: (command, handler) => {
        commandOwner[command] = id;
        coreHost.registeredCommands[command] = handler;
      },
      run: (command, e) => coreHost.run(command, e),
    },
    settings: {
      get: (key) => settingSignal(key).value as never,
      set: (key, value) => {
        settingSignal(key).value = value;
      },
      signal: settingSignal,
    },
    storage: {
      get: (key) => CD.getStored(`cd.x.${id}.${key}`),
      set: (key, value) => CD.setStored(`cd.x.${id}.${key}`, value),
    },
    fetch: (...args) => fetch(...args),
    navigate: (url) => location.assign(url),
    contributions: (kind) =>
      Object.entries(extensionRows())
        .filter(([extensionId]) => !CD.disabledExtensions[extensionId])
        .flatMap(([extensionId, row]) =>
          ((row.contributes[kind] || []) as object[]).map((item) => ({
            ...item,
            ext: extensionId,
          })),
        ) as never,
    extensions: { list: listExtensions, set: setEnabled, version: extensionsVersion },
    signal: abortController.signal,
  };
}

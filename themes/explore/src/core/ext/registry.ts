// The runtime's state (runtime chunk only, one instance): the active extensions, the ones that came
// at run time, who registered each command, core's host, and the on/off switches settings shows.
import info from "virtual:cd-ext-info";
import meta from "virtual:cd-ext-meta";
import { signal } from "@preact/signals-core";
import type { Ctx, ExtInfo, Manifest, Module } from "./api";
import type { Host } from "./host";

/** document, as a short name the minifier can shorten */
export const doc = document;
const isDebug = /[?&]ext=debug\b/.test(location.search);
/** console.debug with ?ext=debug in the URL, else nothing */
export const log = (...args: unknown[]) => isDebug && console.debug("[ext]", ...args);

/** active extensions, in activation order */
export const activeExtensions = new Map<
  string,
  { ctx: Ctx; module: Module; abortController: AbortController }
>();
/** extensions that came at run time (window.CDE): their manifests */
export const extraManifests: Record<string, Manifest> = {};
/** command -> the extension that registered it */
export const commandOwner: Record<string, string> = {};
/** bumped whenever the list of extensions or their state changes (ctx.extensions.version) */
export const extensionsVersion = signal(0);
/** core's host (host.ts), once run() or queue() has set it */
export let coreHost: Host;
/** run() and queue() hand over core's host before anything else */
export const setHost = (host: Host) => {
  coreHost = host;
};

/** JSON.parse that gives the fallback for null or broken text */
export const parseJson = <T>(text: string | null, fallback: T): T => {
  try {
    return text ? JSON.parse(text) : fallback;
  } catch {
    return fallback;
  }
};
/** the user's on/off switches (cd.ext {"<id>":0|1}); a missing id is its default */
export const savedSwitches = () =>
  parseJson<Record<string, 0 | 1>>(coreHost.CD.getStored("cd.ext"), {});
/** every extension's row: the built-in ones (virtual:cd-ext-meta) and those that came later */
export const extensionRows = () => {
  const all: Record<string, (typeof meta)[string]> = { ...meta };
  for (const [id, manifest] of Object.entries(extraManifests))
    all[id] = {
      isDefault: manifest.default !== false,
      isRequired: !!manifest.required,
      contributes: manifest.contributes || {},
      hooks: [],
    };
  return all;
};

/** runs the callback; an error is logged under the extension's id, not thrown */
export const guarded = (id: string, callback: () => unknown) => {
  try {
    return callback();
  } catch (e) {
    console.error(`[cd] extension ${id}`, e);
  }
};

/** ctx.extensions.list(): every extension as Settings shows it */
export function listExtensions(): ExtInfo[] {
  const switches = savedSwitches();
  return Object.entries(extensionRows()).map(([id, row]) => {
    const [name, description] = info[id] || [
      extraManifests[id]?.name || id,
      extraManifests[id]?.description || "",
    ];
    return {
      id,
      name: coreHost.CD.t(`ext.${id}.name`, name),
      description: coreHost.CD.t(`ext.${id}.description`, description),
      on: !coreHost.CD.disabledExtensions[id],
      want: row.isRequired || (switches[id] == null ? row.isDefault : switches[id] === 1),
      required: row.isRequired,
      live: !!activeExtensions.get(id)?.module.deactivate,
      game: !!row.isGame,
    };
  });
}
/** ctx.extensions.set(): saves the user's choice; turns one with deactivate() off at once */
export function setEnabled(id: string, want: boolean) {
  const row = extensionRows()[id];
  if (!row || row.isRequired) return;
  const switches = savedSwitches();
  if (want === row.isDefault) delete switches[id];
  else switches[id] = want ? 1 : 0;
  coreHost.CD.setStored("cd.ext", Object.keys(switches).length ? JSON.stringify(switches) : null);
  // live off: the extension undoes itself; its triggers in core stop, and CSS hides them
  // (is-extension-off-<id>)
  const entry = activeExtensions.get(id);
  if (!want && entry?.module.deactivate) {
    guarded(id, () => entry.module.deactivate?.(entry.ctx));
    entry.abortController.abort();
    activeExtensions.delete(id);
    coreHost.CD.disabledExtensions[id] = 1;
    doc.documentElement.classList.add(`is-extension-off-${id}`);
    for (const command in commandOwner)
      if (commandOwner[command] === id) delete coreHost.registeredCommands[command];
    log("off", id);
  }
  extensionsVersion.value++;
}

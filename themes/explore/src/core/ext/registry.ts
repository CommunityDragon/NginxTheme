// The runtime's state (runtime chunk only, one instance): the active extensions, the ones that came
// at run time, who registered each command, core's host, and the on/off switches settings shows.
import GAME_NAMES from "virtual:cd-games-names";
import { signal } from "@preact/signals-core";
import { extensions } from "../../extensions";
import type { Ctx, ExtInfo, Listed, Manifest, Module } from "./api";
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
let currentHost: Host;
/** core's host (host.ts), once run() or queue() has set it */
export const coreHost = () => currentHost;

/** run() and queue() hand over core's host before anything else */
export const setHost = (host: Host) => {
  currentHost = host;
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
  parseJson<Record<string, 0 | 1>>(currentHost.CD.getStored("cd.ext"), {});

/** an extension as Settings and ctx.contributions() see it */
interface Row {
  /** English */
  name: string;
  /** English */
  description: string;
  isDefault: boolean;
  isRequired: boolean;
  contributes: Listed;
  isGame?: boolean;
}

// Settings lists a game as an extension: its English name and this
const GAME_DESCRIPTION = "Its links in the nav, the game picker, the home tiles and the footer.";

const rowOf = (manifest: Manifest): Row => ({
  name: manifest.name,
  description: manifest.description,
  isDefault: manifest.default !== false,
  isRequired: manifest.required === true,
  contributes: manifest.contributes || {},
});

/** every extension's row: the built-in ones and the games, in id order, then those that came at
 *  run time */
export const extensionRows = () => {
  const all: Record<string, Row> = {};
  for (const id of [...Object.keys(extensions), ...Object.keys(GAME_NAMES)].sort()) {
    all[id] = extensions[id] ? rowOf(extensions[id].manifest) : gameRow(id);
  }
  for (const [id, manifest] of Object.entries(extraManifests)) {
    all[id] = rowOf(manifest);
  }
  return all;
};

function gameRow(id: string): Row {
  return {
    name: GAME_NAMES[id],
    description: GAME_DESCRIPTION,
    isDefault: true,
    isRequired: false,
    contributes: {},
    isGame: true,
  };
}

/** an extension's manifest, built-in or added at run time */
export const manifestOf = (id: string): Manifest | undefined =>
  extensions[id]?.manifest || extraManifests[id];

/** turning it off applies at once: its manifest says `live`, or it has deactivate() */
const isLive = (id: string) =>
  manifestOf(id)?.live === true ||
  typeof activeExtensions.get(id)?.module.deactivate === "function";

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
    const saved = switches[id];
    const hasSaved = saved !== undefined && saved !== null;
    return {
      id,
      name: currentHost.CD.t(`ext.${id}.name`, row.name || id),
      description: currentHost.CD.t(`ext.${id}.description`, row.description || ""),
      on: !currentHost.CD.disabledExtensions[id],
      want: row.isRequired || (hasSaved ? saved === 1 : row.isDefault),
      required: row.isRequired,
      live: isLive(id),
      game: row.isGame === true,
    };
  });
}

/** ctx.extensions.set(): saves the user's choice; turns a live one off at once */
export function setEnabled(id: string, want: boolean) {
  const row = extensionRows()[id];
  if (!row || row.isRequired) {
    return;
  }
  saveSwitch(id, want === row.isDefault ? null : want);
  if (!want && isLive(id)) {
    switchOffNow(id);
  }
  extensionsVersion.value++;
}

/** stores the user's choice in cd.ext; null drops it (back to the default) */
function saveSwitch(id: string, want: boolean | null) {
  const switches = savedSwitches();
  if (want === null) {
    delete switches[id];
  } else {
    switches[id] = want ? 1 : 0;
  }
  currentHost.CD.setStored(
    "cd.ext",
    Object.keys(switches).length ? JSON.stringify(switches) : null,
  );
}

/**
 * Live off: the extension undoes itself (deactivate(), then its signal aborts, which takes down
 * what it put in places); its triggers in core stop, and CSS hides them (is-extension-off-<id>).
 */
function switchOffNow(id: string) {
  const entry = activeExtensions.get(id);
  if (entry) {
    guarded(id, () => entry.module.deactivate?.(entry.ctx));
    entry.abortController.abort();
    activeExtensions.delete(id);
  }
  currentHost.CD.disabledExtensions[id] = 1;
  doc.documentElement.classList.add(`is-extension-off-${id}`);
  for (const command in commandOwner) {
    if (commandOwner[command] === id) {
      delete currentHost.registeredCommands[command];
    }
  }
  log("off", id);
}

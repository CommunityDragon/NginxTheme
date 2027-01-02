// The runtime's state (runtime chunk only, one instance): the active extensions, the ones that came
// at run time, who registered each command, core's host, and the on/off switches settings shows.

import entries from "virtual:cd-extensions";
import GAME_NAMES from "virtual:cd-games-names";
import { signal } from "@preact/signals-core";
import type { ExtInfo, FileAction, FolderAction } from "../../api/types";
import type { Entry } from "./compile";
import type { Host } from "./host";

/** document, as a short name the minifier can shorten */
export const doc = document;
const isDebug = /[?&]ext=debug\b/.test(location.search);
/** console.debug with ?ext=debug in the URL, else nothing */
export const log = (...args: unknown[]) => isDebug && console.debug("[ext]", ...args);

/** active extensions, in activation order: aborting one's controller undoes all it did */
export const activeExtensions = new Map<string, AbortController>();
/** the extension whose page is open (core/tear.ts), which goes on its own */
export const openPages = new Map<string, AbortController>();
/** the extensions that have a preview in the details panel (previews.ts) */
export const openPreviews = new Map<string, AbortController>();

/** extensions that came at run time (window.CDE), compiled */
export const extraEntries: Record<string, Entry> = {};
/** command -> the extension that registered it */
export const commandOwner: Record<string, string> = {};
/** bumped whenever the list of extensions or their state changes (ext.extensions.version) */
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

/** an extension, built-in or added at run time */
export const entryOf = (id: string): Entry | undefined => entries[id] || extraEntries[id];

/** an extension as Settings and ext.contributions() see it */
interface Row {
  /** English */
  name: string;
  /** English */
  description: string;
  isDefault: boolean;
  isRequired: boolean;
  fileActions?: FileAction[];
  folderActions?: FolderAction[];
  isGame?: boolean;
}

// Settings lists a game as an extension: its English name and this
const GAME_DESCRIPTION = "Its links in the nav, the game picker, the home tiles and the footer.";

const rowOf = (entry: Entry): Row => ({
  name: entry.name,
  description: entry.description,
  isDefault: entry.default !== false,
  isRequired: entry.required === true,
  fileActions: entry.fileActions,
  folderActions: entry.folderActions,
});

/** every extension's row: the built-in ones and the games, in id order, then those that came at
 *  run time */
export const extensionRows = () => {
  const all: Record<string, Row> = {};
  for (const id of [...Object.keys(entries), ...Object.keys(GAME_NAMES)].sort()) {
    all[id] = entries[id] ? rowOf(entries[id]) : gameRow(id);
  }
  for (const [id, entry] of Object.entries(extraEntries)) {
    all[id] = rowOf(entry);
  }
  return all;
};

function gameRow(id: string): Row {
  return {
    name: GAME_NAMES[id],
    description: GAME_DESCRIPTION,
    isDefault: true,
    isRequired: false,
    isGame: true,
  };
}

/** a broken rule: thrown in development, so it is seen; logged in production */
export function fail(id: string, message: string) {
  const text = `[cd] extension ${id}: ${message}`;
  if (import.meta.env.MODE === "development") {
    throw new Error(text);
  }
  console.error(text);
}

/** runs the callback; an error is logged under the extension's id, not thrown */
export const guarded = (id: string, callback: () => unknown) => {
  try {
    return callback();
  } catch (e) {
    console.error(`[cd] extension ${id}`, e);
  }
};

/** ext.extensions.list(): every extension as Settings shows it */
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
      game: row.isGame === true,
    };
  });
}

/** ext.extensions.set(): saves the user's choice; turning one off applies at once */
export function setEnabled(id: string, want: boolean) {
  const row = extensionRows()[id];
  if (!row || row.isRequired) {
    return;
  }
  saveSwitch(id, want === row.isDefault ? null : want);
  if (!want) {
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
 * Turns an extension off now: its signal aborts, which undoes what it put in places, its
 * listeners, hooks, services and commands; its triggers in core stop, and CSS hides what it
 * reserved (is-extension-off-<id>). Also for one whose render threw (places.ts).
 */
export function switchOffNow(id: string) {
  const abortController = activeExtensions.get(id);
  activeExtensions.delete(id);
  abortController?.abort();
  currentHost.CD.disabledExtensions[id] = 1;
  openPreviews.get(id)?.abort();
  if (openPages.has(id)) {
    currentHost.closePage();
  }
  doc.documentElement.classList.add(`is-extension-off-${id}`);
  for (const command in commandOwner) {
    if (commandOwner[command] === id) {
      delete currentHost.registeredCommands[command];
      delete commandOwner[command];
    }
  }
  log("off", id);
}

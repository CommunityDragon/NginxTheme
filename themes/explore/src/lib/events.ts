// The names that join files which never import each other: the events on `document` and the hooks
// and services of extensions (ext.emit, ext.on; ext.provide, ext.use). Each name is declared once,
// here, so "find all references" on it lists every file that sends or hears it. The strings are
// public, since run-time extensions listen for them too: never change them.

import type { FileAction } from "../api/types";
import type { ListRows } from "./rows";

/** what SELECTION_EVENT carries: the selected file, or null when nothing is selected */
export interface SelectedFile {
  name: string;
  href: string;
  /** the absolute address */
  url: string;
  /** chosen with the keyboard */
  kb: boolean;
}

/** the selection changed. Sent by details. */
export const SELECTION_EVENT = "cd:sel";
/** the pin list changed. Sent by details' pin button. */
export const PINS_EVENT = "cd:pins";
/** more of the listing's rows show their names, sizes and dates. Sent by boot (boot/rows.ts); vlist
 *  fits the names. */
export const ROWS_EVENT = "cd:rows";
/** the listing's rows were reordered. Sent by sort; vlist and grid repaint. */
export const SORT_EVENT = "cd:sort";
/** the versions that the channels are on changed (lib/stored-versions.ts). Sent by ver; the details panel
 *  offers links to them. */
export const VERSIONS_EVENT = "cd:versions";
/** the toolbar filter changed on a big listing. Sent by core/filter.ts; vlist filters. */
export const FILTER_EVENT = "cd:filter";
/** the search palette is up. Sent by search; the phone menu's sheet closes behind it. */
export const SEARCH_OPEN_EVENT = "cd:search-open";
/** the view shows another subject, CD.subject (lib/view-subject.ts). Sent by sounds and model. */
export const SUBJECT_EVENT = "cd:subject";

/** the file buttons of the extensions a visitor added changed (all of them, each time). Sent by
 *  store; the details panel draws them beside the built-in ones. */
export const ADDED_FILE_ACTIONS_EVENT = "cd:added-file-actions";

/** each event and the `detail` it carries */
interface DocumentEvents {
  [SELECTION_EVENT]: SelectedFile | null;
  [PINS_EVENT]: undefined;
  [ROWS_EVENT]: HTMLTableRowElement[];
  [SORT_EVENT]: undefined;
  [VERSIONS_EVENT]: undefined;
  /** the trimmed, lowercased query */
  [FILTER_EVENT]: string;
  [SEARCH_OPEN_EVENT]: undefined;
  [SUBJECT_EVENT]: undefined;
  [ADDED_FILE_ACTIONS_EVENT]: FileAction[];
}

type EventName = keyof DocumentEvents;

/** dispatches the event on `document` */
export function sendEvent<Name extends EventName>(name: Name, detail?: DocumentEvents[Name]) {
  document.dispatchEvent(new CustomEvent(name, { detail }));
}

/** listens for the event on `document`; returns the removal */
export function onEvent<Name extends EventName>(
  name: Name,
  handler: (detail: DocumentEvents[Name]) => void,
): () => void {
  const listener = (event: Event) => handler((event as CustomEvent<DocumentEvents[Name]>).detail);
  document.addEventListener(name, listener);
  return () => document.removeEventListener(name, listener);
}

// Hooks (ext.emit, ext.on): a manifest's `start: { on }` starts its extension on the first one.

/** the phone menu opened. Emitted by navmenu; settings and search get ready. */
export const NAV_OPEN_HOOK = "nav:open";

/** A service: a value one extension provides (ext.provide) and others use (ext.use). Only the
 *  provider's manifest names it (contributes.provides), so using it starts the provider first.
 *  The type parameter is the value's type; the string is the name. */
export type Service<T> = string & { readonly service?: T };

/** a service's name, typed with its value */
export const defineService = <T>(name: string) => name as Service<T>;

/** On a missing page: given the path's segments, the closest address that exists (a folder path,
 *  "/…/"), or nothing. Used by nf; provided by none of the extensions here yet. */
export const NOT_FOUND_CLOSEST =
  defineService<(segments: string[]) => string | undefined | Promise<string | undefined>>(
    "notFound:closest",
  );

/** Used by search; provided by find: shows the page that finds a picture with this one, over the page
 *  that is there. A picture is in no address, so the page cannot be loaded with it. */
export const FIND_PICTURE = defineService<(picture: File) => void>("find:picture");

/** Used by store; provided by details once its panel is in the page, with the details.top place in
 *  it: true. */
export const DETAILS_PANEL = defineService<true>("details:panel");

/** Used by details, grid and sort on a big listing (html.big); provided by vlist: the rows it took
 *  over from the table, ListRows (lib/rows.ts). Sort reorders them in place. */
export const LIST_ROWS = defineService<ListRows>("list:rows");

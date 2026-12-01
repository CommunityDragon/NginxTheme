// The names that join files which never import each other: the events on `document` and the hooks
// on ctx.hooks. Each name is declared once, here, so "find all references" on it lists every file
// that sends or hears it. The strings are public, since run-time extensions listen for them too:
// never change them.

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
/** the listing's rows were reordered. Sent by sort; vlist and grid repaint. */
export const SORT_EVENT = "cd:sort";
/** the toolbar filter changed on a big listing. Sent by core/filter.ts; vlist filters. */
export const FILTER_EVENT = "cd:filter";
/** the search palette is up. Sent by search; the phone menu's sheet closes behind it. */
export const SEARCH_OPEN_EVENT = "cd:search-open";

/** each event and the `detail` it carries */
interface DocumentEvents {
  [SELECTION_EVENT]: SelectedFile | null;
  [PINS_EVENT]: undefined;
  [SORT_EVENT]: undefined;
  /** the trimmed, lowercased query */
  [FILTER_EVENT]: string;
  [SEARCH_OPEN_EVENT]: undefined;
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

// Hooks (ctx.hooks.emit, ctx.hooks.ask). A manifest's `{ hook }` condition activates its extension
// on the first one. core/ext/hooks.ts emits the first four from core's own events.

/** a listing's file is selected; detail: SelectedFile | null */
export const FILE_SELECT_HOOK = "file:select";
/** the pin list changed */
export const PINS_CHANGE_HOOK = "pins:change";
/** dark mode went on or off; detail: boolean */
export const THEME_CHANGE_HOOK = "theme:change";
/** history moved (popstate, hashchange); detail: the address */
export const ROUTE_CHANGE_HOOK = "route:change";
/** the phone menu opened. Emitted by navmenu; settings and search get ready. */
export const NAV_OPEN_HOOK = "nav:open";
/** asked by nf on a missing page with the path's segments; answered with the closest address */
export const NOT_FOUND_CLOSEST_HOOK = "notFound:closest";
/** asked by details, grid and sort on a big listing (html.big); answered by vlist with the rows it
 *  took over from the table: ListRows (lib/rows.ts). Sort reorders them in place. */
export const LIST_ROWS_HOOK = "list:rows";

// What an added extension may know about the page: where it is, the open folder's rows and the
// chosen file, as plain data. Only for the public folders of the games the site lists: nothing runs
// on a page outside them, so a folder that needs a sign-in never reaches an extension.
import { type Signal, signal } from "@preact/signals";
import type { PageExt } from "../../../api";
import { onEvent, SELECTION_EVENT } from "../../../lib/events";
import { bytesOf, decodeSafely, type Row, readyRows, timestamp } from "../../../lib/rows";
import type { PageFile, PageRoute, PlaceName } from "./protocol";

export interface PageFacts {
  route: PageRoute;
  /** the places on this page, "view" only for the extension whose own page is open */
  placesFor: (id: string) => PlaceName[];
  /** the open folder's rows, read once */
  rows: () => Promise<PageFile[]>;
  /** the chosen file */
  selection: Signal<PageFile | null>;
  /** a file is chosen: known at once, the file itself only when the rows were read */
  hasSelection: Signal<boolean>;
  /** the file in the page's address was looked up */
  ready: Promise<void>;
}

/** the side column is there from this width on (core/ext/tables.ts) */
const SIDE_COLUMN = "(min-width:1241px)";

/** whether added extensions may run on this page at all */
export function mayRunHere(CD: CDGlobal) {
  const isHome = CD.segments.length === 0;
  return CD.pageType !== "nf" && (isHome || CD.gameRoot !== "");
}

/** the facts of this page; `ownView` is the id of the extension whose own page is open */
export function pageFacts(ext: PageExt, ownView: string): PageFacts {
  const { CD, route, signal: signalOff } = ext;
  let rows: Promise<PageFile[]> | undefined;
  const selection = signal<PageFile | null>(null);
  const hasSelection = signal(false);
  const readRows = () => {
    rows ??= readyRows(ext).then((all) => all.map((row) => pageFile(CD, row)));
    return rows;
  };

  const choose = async (name: string | undefined) => {
    hasSelection.value = name !== undefined;
    const all = name === undefined ? [] : await readRows();
    selection.value = all.find((file) => !file.isFolder && file.name === name) ?? null;
  };
  signalOff.addEventListener(
    "abort",
    onEvent(SELECTION_EVENT, (file) => choose(file?.name)),
  );
  // chosen before this started: it is in the address (details)
  const chosen = /^#f=(.+)$/.exec(location.hash)?.[1];
  const ready = choose(chosen && CD.view === "" ? decodeSafely(chosen) : undefined);

  const isListing = CD.pageType === "dir" && CD.view === "";
  const everywhere: PlaceName[] = ["nav.actions", "footer.actions", "notice.actions"];
  const beside: PlaceName[] = matchMedia(SIDE_COLUMN).matches ? ["side"] : [];
  const inFolder: PlaceName[] = isListing ? ["details.top", "view.actions", ...beside] : [];
  return {
    route: {
      game: CD.gameRoot,
      patch: route.patch,
      folder: route.prefix,
      path: `/${CD.segments.map((segment) => `${segment}/`).join("")}`,
      isOwnView: false,
    },
    placesFor: (id) => [...everywhere, ...inFolder, ...(id === ownView ? ["view" as const] : [])],
    rows: readRows,
    selection,
    hasSelection,
    ready,
  };
}

/** a row as an extension gets it */
function pageFile(CD: CDGlobal, row: Row): PageFile {
  // a sorted listing carries its order in its folders' links
  const href = row.href.split("?")[0];
  return {
    name: row.name,
    url: new URL(href, location.origin + CD.pathname).href,
    size: row.dir ? 0 : Math.round(bytesOf(row.size)),
    date: timestamp(row.date),
    isFolder: row.dir,
  };
}

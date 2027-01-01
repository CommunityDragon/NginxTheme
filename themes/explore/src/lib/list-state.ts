// The state of a view with lists of a game's things and a page for each, in a sheet over them: which of them shows
// (lib/list-pages), what the files have about it (lib/file-library), and what the filters leave of a list.
import { computed, effect, type ReadonlySignal } from "@preact/signals";
import { type AnyLists, type FileLibrary, lookupKey, type Wanted } from "./file-library";
import { createFileLoading } from "./file-loading";
import { type Entry, filtersAmong } from "./filtered";
import { createListPages, type ListAddress, type ListPicks } from "./list-pages";
import { nearestName, spelled } from "./nearest-name";
import { createSearchWords, type WordSource } from "./search-words";
import type { SheetSwitch } from "./sheet-switch";
import { showSubject, type ViewSubject } from "./view-subject";

/** a thing of any view with lists */
export interface ListedThing {
  kind: string;
  thing: { id: string; name: string };
}

/** a page to go to */
export interface ListTargetOf<Listed extends ListedThing> {
  /** the kind of a thing, or a list of several */
  kind: Listed["kind"] | (string & {});
  key: string;
  part?: string;
  filters?: Partial<Record<string, string[]>>;
  /** what is typed in the filter there */
  text?: string;
}

/** what the parts of such a view need of its state (components/ThingSheet, Shelves, ListHeader, …) */
export interface ListView<Listed extends ListedThing> {
  picks: ReadonlySignal<ListPicks<string>>;
  /** the list that shows, also under a thing of another one */
  list: ReadonlySignal<string>;
  text: ReadonlySignal<string>;
  filterSheet: SheetSwitch;
  shown: ReadonlySignal<Listed | undefined>;
  status: ReadonlySignal<ListStatus>;
  isListed: ReadonlySignal<boolean>;
  /** its files could not be loaded */
  isListFailed: ReadonlySignal<boolean>;
  found: ReadonlySignal<Listed[]>;
  /** a name of the list that is nearly what was typed, when nothing is found; "" for none */
  nearest: ReadonlySignal<string>;
  isFiltered: ReadonlySignal<boolean>;
  type: (text: string) => void;
  clearFilters: () => void;
  again: () => void;
  pick(picked: ListPicks<string>, options?: { isBack?: boolean }): void;
  close: () => void;
  linkTo(to: ListTargetOf<ListedThing>): { href: string; onPick: () => void };
}

/** `none`: the version does not have such a thing */
export type ListStatus = "waiting" | "done" | "none" | "failed";

/** a thing with the kind that it is of, by which its page is found */
export type ListedIn<Lists extends AnyLists<Lists, string>> = {
  [K in keyof Lists & string]: { kind: K; thing: Lists[K][number] };
}[keyof Lists & string];

type Named<Lists> = { [K in keyof Lists]: { id: string; name: string }[] };

/** what the state asks of a library, whatever it knows about its things. One whose lists know everything has nothing
 *  to say about the rest */
export interface StateLibrary<Lists extends AnyLists<Lists, string>>
  extends Pick<FileLibrary<Lists>, "byId" | "loaded" | "want">,
    Partial<Pick<FileLibrary<Lists>, "restOf">> {
  whole?: (kind: keyof Lists & string, id: string) => unknown;
}

/** what a view's lists are made of; `Kind` is a kind of files, or a list of several */
export interface ListStateOptions<Lists extends Named<Lists>, Kind extends string, Filters, Group> {
  library: StateLibrary<Lists>;
  search?: WordSource;
  address: ListAddress<Kind, Filters>;
  /** what the address calls one thing of a kind */
  parameters: Record<keyof Lists & string, string>;
  /** what each list can be narrowed down by */
  filters: Record<Kind, readonly string[]>;
  /** the files that a list is drawn with */
  filesOf: (kind: Kind) => (keyof Lists & string)[];
  /** those that the page of one of its things shows besides */
  filesOfPage: (kind: Kind) => (keyof Lists & string)[];
  /** what a page is about that is not one of the things, undefined for the others */
  subjectOf?: (picks: ListPicks<Kind>) => ViewSubject | undefined;
  /** the things of a list, ready to be looked through */
  entriesOf: (kind: Kind) => Entry<ListedIn<Lists>>[];
  /** what is left of them, under their headings */
  groupsOf: (
    entries: Entry<ListedIn<Lists>>[],
    place: { kind: Kind; filters: Filters; text: string },
  ) => Group[];
}

/** starts at what the page's address says, and follows it until the view has `ended` */
export function createListState<
  Lists extends Named<Lists>,
  Kind extends string,
  Filters extends Partial<Record<string, string[]>>,
  Group extends { things: ListedIn<Lists>[] },
>(options: ListStateOptions<Lists, Kind, Filters, Group>, ended: AbortSignal) {
  type FileKind = keyof Lists & string;
  type Listed = ListedIn<Lists>;
  const { library, parameters } = options;
  const pages = createListPages<Kind, Filters>(options.address, ended);
  const { picks, list, filters, text } = pages;
  /** a view can have pages about something that is in none of the lists: it says itself what is there */
  const isFile = (kind: string): kind is Kind & FileKind => kind in parameters;

  /** what the page is about, undefined on a list. A light list knows only a part of it, and library.whole all */
  const shown = computed((): Listed | undefined => {
    const { kind, key } = picks.value;
    const isThing = isFile(kind) && key !== "";
    const thing = isThing
      ? (library.byId[kind].value.get(lookupKey(key)) ?? library.whole?.(kind, key))
      : undefined;
    return thing ? ({ kind, thing } as unknown as Listed) : undefined;
  });

  const forList = computed(() => options.filesOf(list.value));
  /** a page waits for all it shows, so that nothing moves later */
  const needed = computed((): Wanted<Lists>[] => {
    const { kind, key } = picks.value;
    if (!key) {
      return forList.value;
    }
    const ofKind = options.filesOf(kind);
    const rest = isFile(kind) && ofKind.includes(kind) && library.restOf?.(kind, key);
    return [...forList.value, ...ofKind, ...options.filesOfPage(kind), ...(rest || [])];
  });
  const loading = createFileLoading<Wanted<Lists>>({ ...library, needed, page: picks }, ended);

  const status = computed((): ListStatus => {
    const { kind, key } = picks.value;
    const isReady = loading.isReady.value;
    const isKnown = isReady || (isFile(kind) && library.loaded.value.has(kind));
    if (key && isFile(kind) && isKnown && !shown.value) {
      return "none";
    }
    if (isReady) {
      return "done";
    }
    return loading.isFailed.value ? "failed" : "waiting";
  });

  const areThere = (files: FileKind[]) => files.every((file) => library.loaded.value.has(file));
  /** the list is there */
  const isListed = computed(() => areThere(forList.value));
  const isListFailed = computed(() => !isListed.value && loading.isFailed.value);
  /** the page can stand with what the list of its kind knows of its thing, while the rest is on its way */
  const isOutlined = computed(
    () =>
      status.value === "waiting" &&
      shown.value !== undefined &&
      areThere(options.filesOf(picks.value.kind)),
  );
  const words = options.search && createSearchWords({ ...options.search, text }, ended);
  const entries = computed(() => {
    const rows = isListed.value ? options.entriesOf(list.value) : [];
    if (!words) {
      return rows;
    }
    return rows.map((row) => ({
      ...row,
      search: words(parameters[row.thing.kind], row.thing.thing.id),
    }));
  });
  const groups = computed(() =>
    options.groupsOf(entries.value, {
      kind: list.value,
      filters: filters.value,
      text: text.value,
    }),
  );
  /** all of the groups, one after the other */
  const found = computed((): Listed[] => groups.value.flatMap(({ things }) => things));
  const names = computed(() => entries.value.map(({ thing }) => spelled(thing.thing.name)));
  const nearest = computed(() =>
    isListed.value && found.value.length === 0 ? nearestName(text.value, names.value) : "",
  );
  /** something is picked or typed that the list is narrowed down by */
  const isFiltered = computed(() => {
    const picked = filtersAmong(options.filters[list.value], filters.value);
    return text.value !== "" || Object.keys(picked).length > 0;
  });

  // the tab's title says what this is about
  effect(() => {
    const own = options.subjectOf?.(picks.value);
    if (own || picks.value.key === "") {
      showSubject(own);
    } else if (shown.value) {
      const { kind, thing } = shown.value;
      showSubject({ name: thing.name || thing.id, params: { [parameters[kind]]: thing.id } });
    }
  });

  return {
    ...pages,
    shown,
    status,
    isListed,
    isListFailed,
    isOutlined,
    entries,
    groups,
    found,
    nearest,
    isFiltered,
    again: loading.load,
  };
}

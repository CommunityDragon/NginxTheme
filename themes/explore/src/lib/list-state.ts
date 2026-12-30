// The state of a view with lists of a game's things and a page for each: which of them shows
// (lib/list-pages), what the files have about it (lib/file-library), and what the filters leave of a list.
import { computed, effect, type ReadonlySignal } from "@preact/signals";
import { type AnyLists, type FileLibrary, lookupKey } from "./file-library";
import { createFileLoading } from "./file-loading";
import { type Entry, filtersAmong } from "./filtered";
import { createListPages, type ListAddress, type ListPicks } from "./list-pages";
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

/** what the parts of such a view need of its state (components/ListSide, Shelves, ListHeader, …) */
export interface ListView<Listed extends ListedThing> {
  picks: ReadonlySignal<ListPicks<string>>;
  text: ReadonlySignal<string>;
  shown: ReadonlySignal<Listed | undefined>;
  status: ReadonlySignal<ListStatus>;
  isListed: ReadonlySignal<boolean>;
  found: ReadonlySignal<Listed[]>;
  isFiltered: ReadonlySignal<boolean>;
  type: (text: string) => void;
  clearFilters: () => void;
  again: () => void;
  pick(picked: ListPicks<string>): void;
  linkTo(to: ListTargetOf<ListedThing>): { href: string; onPick: () => void };
}

/** `none`: the version does not have such a thing */
export type ListStatus = "waiting" | "done" | "none" | "failed";

/** a thing with the kind that it is of, by which its page is found */
export type ListedIn<Lists extends AnyLists<Lists>> = {
  [K in keyof Lists & string]: { kind: K; thing: Lists[K][number] };
}[keyof Lists & string];

type Named<Lists> = { [K in keyof Lists]: { id: string; name: string }[] };

/** what a view's lists are made of; `Kind` is a kind of files, or a list of several */
export interface ListStateOptions<Lists extends Named<Lists>, Kind extends string, Filters, Group> {
  library: Omit<FileLibrary<Lists>, "words">;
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
  const { picks, filters, text } = pages;
  /** a view can have pages about something that is in none of the lists: it says itself what is there */
  const isFile = (kind: string): kind is Kind & FileKind => kind in parameters;

  /** what the page is about, undefined on a list */
  const shown = computed((): Listed | undefined => {
    const { kind, key } = picks.value;
    const isThing = isFile(kind) && key !== "";
    const thing = isThing ? library.byId[kind].value.get(lookupKey(key)) : undefined;
    return thing && ({ kind, thing } as unknown as Listed);
  });

  const forList = computed(() => options.filesOf(picks.value.kind));
  /** a page waits for all it shows, so that nothing moves later */
  const needed = computed(() => {
    const { kind, key } = picks.value;
    return key ? [...forList.value, ...options.filesOfPage(kind)] : forList.value;
  });
  const loading = createFileLoading<keyof Lists>({ ...library, needed, page: picks }, ended);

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

  /** the list is there */
  const isListed = computed(() => forList.value.every((file) => library.loaded.value.has(file)));
  const entries = computed(() => (isListed.value ? options.entriesOf(picks.value.kind) : []));
  const groups = computed(() => {
    const { kind } = picks.value;
    return options.groupsOf(entries.value, { kind, filters: filters.value, text: text.value });
  });
  /** all of the groups, one after the other */
  const found = computed((): Listed[] => groups.value.flatMap(({ things }) => things));
  /** something is picked or typed that the list is narrowed down by */
  const isFiltered = computed(() => {
    const picked = filtersAmong(options.filters[picks.value.kind], filters.value);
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
    entries,
    groups,
    found,
    isFiltered,
    again: loading.load,
  };
}

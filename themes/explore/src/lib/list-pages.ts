// A view with lists of things and a page for each thing, in a sheet over its list (components/ThingSheet): what
// shows, how the list is narrowed down, and the browser's history of both. The address has all of it.
import { batch, signal } from "@preact/signals";
import { lookupKey } from "./file-library";
import { createSheetSwitch } from "./sheet-switch";
import {
  directionOf,
  leaveSheet,
  newPage,
  pageDepth,
  scrollBack,
  slideTo,
  toTop,
  toWhereItWas,
} from "./view-pages";

/** which page shows */
export interface ListPicks<Kind> {
  /** the list */
  kind: Kind;
  /** the thing's id in the files, "" for the whole list */
  key: string;
}

/** a list with its filters, or one thing: what the address says */
export interface ListPlace<Kind, Filters> extends ListPicks<Kind> {
  /** the picked ids of each filter: one of them has to fit */
  filters: Filters;
  /** what is typed in the filter */
  text: string;
  /** what is picked on the page of a thing, "" for nothing */
  part: string;
}

/** what a page starts with */
interface PickOptions<Filters> {
  /** picked on the page of a thing, which shows it itself */
  part?: string;
  /** in place of those that stay from a list to a similar one */
  filters?: Filters;
  /** typed in the filter of the list it goes to */
  text?: string;
  /** it comes before the one that shows */
  isBack?: boolean;
}

/** a page to go to, and what it starts with */
export interface ListTarget<Kind, Filters> extends ListPicks<Kind>, PickOptions<Filters> {}

/** how a view writes its address */
export interface ListAddress<Kind, Filters> {
  /** its lists in the order of their names on the page */
  kinds: readonly Kind[];
  read: () => ListPlace<Kind, Filters>;
  write: (place: ListPlace<Kind, Filters>) => string;
  /** whether two lists have the same filters, which stay from one to the other */
  isAlike?: (one: Kind, other: Kind) => boolean;
  /** a thing takes the place of the list, and is in no sheet over it */
  isInPlace?: boolean;
}

/** how long after the last letter the address has it: browsers refuse one for every letter */
const ADDRESS_AFTER_MS = 300;

/** starts at what the page's address says, and follows Back and Forward until it has `ended` */
export function createListPages<
  Kind extends string,
  Filters extends Partial<Record<string, string[]>>,
>(address: ListAddress<Kind, Filters>, ended: AbortSignal) {
  const { kinds, isAlike = (one, other) => one === other } = address;
  const place = address.read();
  const picks = signal<ListPicks<Kind>>({ kind: place.kind, key: place.key });
  /** the list that shows, also under a thing of another one */
  const list = signal(place.kind);
  const filters = signal<Filters>(place.filters);
  const text = signal(place.text);
  const part = signal(place.part);
  let depth = pageDepth();

  /** the page's address says what shows, without a new entry */
  function writeAddress() {
    // a thing of another list than the one under it has nothing to do with its filters
    const isOfList = isAlike(picks.peek().kind, list.peek());
    const url = address.write({
      ...picks.peek(),
      filters: isOfList ? filters.peek() : ({} as Filters),
      text: isOfList ? text.peek() : "",
      part: part.peek(),
    });
    window.history.replaceState(window.history.state, "", url);
  }

  /** goes to a page; the way back leads to the same place on this one */
  function pick(picked: ListPicks<Kind>, options: PickOptions<Filters> = {}) {
    const before = picks.peek();
    if (picked.kind === before.kind && lookupKey(picked.key) === lookupKey(before.key)) {
      return;
    }
    newPage();
    depth = pageDepth();
    const change = () =>
      batch(() => {
        picks.value = picked;
        part.value = options.part ?? "";
        if (isList(picked)) {
          showList(picked.kind, options);
        }
        writeAddress();
      });
    slideTo(directionTo(before, picked, options), change, options.part ? undefined : toTop);
  }

  /** the list under a thing stays as it is */
  const isList = ({ key }: ListPicks<Kind>) => key === "" || address.isInPlace === true;

  function showList(kind: Kind, options: PickOptions<Filters>) {
    if (options.filters || !isAlike(kind, list.peek())) {
      filters.value = options.filters ?? ({} as Filters);
      text.value = "";
    }
    text.value = options.text ?? text.value;
    list.value = kind;
  }

  /** the lists lie beside each other as their names do */
  function directionTo(
    before: ListPicks<Kind>,
    after: ListPicks<Kind>,
    { isBack = false }: PickOptions<Filters>,
  ) {
    const isBefore = kinds.indexOf(after.kind) < kinds.indexOf(before.kind);
    if (address.isInPlace) {
      return after.key === "" && (isBefore || after.kind === before.kind) ? "back" : "forward";
    }
    return directionOf(before, after, isBack || (after.key === "" && isBefore));
  }

  /** from a thing to the list under it, or to another one when its address was opened */
  const close = (kind = list.peek()) => leaveSheet(() => pick({ kind, key: "" }));

  /** the same page by its right name */
  function correct(picked: ListPicks<Kind>, pickedPart = part.peek()) {
    batch(() => {
      picks.value = picked;
      part.value = pickedPart;
      if (isList(picked)) {
        list.value = picked.kind;
      }
    });
    writeAddress();
  }

  /** a link to a page: the filters stay on the way to a thing of the list that shows, and to a similar
   *  list, unless it has others */
  function linkTo({
    kind,
    key,
    part = "",
    filters: others,
    text: typed,
  }: ListTarget<Kind, Filters>) {
    const isKept = !others && isAlike(kind, list.value);
    const kept = isKept ? { filters: filters.value, text: text.value } : undefined;
    const target = { filters: others ?? ({} as Filters), text: "", ...kept };
    target.text = typed ?? target.text;
    return {
      href: address.write({ kind, key, part, ...target }),
      onPick: () => pick({ kind, key }, { part, filters: others, text: typed }),
    };
  }

  /** another choice of a filter; none shows everything */
  function pickFilter(name: keyof Filters, ids: string[]) {
    const { [name]: _before, ...others } = filters.peek();
    filters.value = (ids.length > 0 ? { ...others, [name]: ids } : others) as Filters;
    writeAddress();
  }

  /** the same, when something else then stands in the place of the list: the way back leads to the list */
  function openFilter(name: keyof Filters, ids: string[]) {
    newPage();
    depth = pageDepth();
    slideTo(ids.length > 0 ? "forward" : "back", () => pickFilter(name, ids), toTop);
  }

  let writing = 0;
  function type(typed: string) {
    text.value = typed;
    window.clearTimeout(writing);
    writing = window.setTimeout(writeAddress, ADDRESS_AFTER_MS);
  }

  function clearFilters() {
    batch(() => {
      filters.value = {} as Filters;
      text.value = "";
    });
    writeAddress();
  }

  function pickPart(picked: string) {
    part.value = picked;
    writeAddress();
  }

  const onBack = (event: PopStateEvent) => {
    const before = picks.peek();
    const after = address.read();
    const change = () =>
      batch(() => {
        picks.value = { kind: after.kind, key: after.key };
        part.value = after.part;
        if (isList(after)) {
          list.value = after.kind;
          filters.value = after.filters;
          text.value = after.text;
        }
      });
    const isBack = pageDepth() < depth;
    const beside = isBack ? "back" : "forward";
    const direction = address.isInPlace ? beside : directionOf(before, after, isBack);
    const isSamePage = pageDepth() === depth;
    depth = pageDepth();

    if (isSamePage && after.kind === before.kind && after.key === before.key) {
      change();
    } else if (event.hasUAVisualTransition) {
      // a swipe back on a phone has moved the page already
      change();
      toWhereItWas();
    } else {
      slideTo(direction, change, scrollBack);
    }
  };
  /** the filters have a sheet of their own (components/ListFilters) */
  const filterSheet = createSheetSwitch("filters", ended, writeAddress);
  window.addEventListener("popstate", onBack, { signal: ended });

  return {
    picks,
    list,
    filters,
    filterSheet,
    text,
    part,
    pick,
    close,
    correct,
    linkTo,
    pickFilter,
    openFilter,
    type,
    clearFilters,
    pickPart,
    writeAddress,
  };
}

// A view with lists of things and a page for each thing: what shows, how the list is narrowed down, and the
// browser's history of both. The address has all of it.
import { batch, signal } from "@preact/signals";
import { lookupKey } from "./file-library";
import { newPage, pageDepth, scrollBack, slideTo, toTop, toWhereItWas } from "./view-pages";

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
  const filters = signal<Filters>(place.filters);
  const text = signal(place.text);
  const part = signal(place.part);
  let depth = pageDepth();

  /** the page's address says what shows, without a new entry */
  function writeAddress() {
    const url = address.write({
      ...picks.peek(),
      filters: filters.peek(),
      text: text.peek(),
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
        if (options.filters || !isAlike(picked.kind, before.kind)) {
          filters.value = options.filters ?? ({} as Filters);
          text.value = "";
        }
        text.value = options.text ?? text.value;
        writeAddress();
      });
    slideTo(directionTo(before, picked), change, options.part ? undefined : toTop);
  }

  /** the lists lie beside each other as their names do; a thing lies behind its list */
  function directionTo(before: ListPicks<Kind>, after: ListPicks<Kind>) {
    const isBack =
      after.key === "" &&
      (after.kind === before.kind || kinds.indexOf(after.kind) < kinds.indexOf(before.kind));
    return isBack ? "back" : "forward";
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
    const isKept = !others && isAlike(kind, picks.value.kind);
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
        filters.value = after.filters;
        text.value = after.text;
        part.value = after.part;
      });
    const direction = pageDepth() < depth ? "back" : "forward";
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
  window.addEventListener("popstate", onBack, { signal: ended });

  return {
    picks,
    filters,
    text,
    part,
    pick,
    linkTo,
    pickFilter,
    openFilter,
    type,
    clearFilters,
    pickPart,
    writeAddress,
  };
}

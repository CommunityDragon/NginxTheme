// The object rows: paged in as a sentinel scrolls into view, their bodies filled in idle time. Only
// what is expanded is in the DOM, and a selection patches its row in place.

import type { ComponentChildren } from "preact";
import { JsonBlock } from "../../../components/JsonBlock";
import type { Translate } from "../../../lib/dict";
import { fragment } from "../../../lib/fragment";
import { inIdleTime } from "../../../lib/idle";
import { pageAddress } from "../../../lib/page-address";
import { ObjectRow } from "../components/ObjectRow";
import type { BinFile, BinObject, Entry } from "./data";
import type { Tree } from "./tree";
import type { ViewState } from "./view";

const PAGE_SIZE = 80; // object rows appended per page
/** how far below the view the sentinel starts paging the next rows in */
const SENTINEL_MARGIN = "600px";
/** the first slice of a page's bodies is built at once, for this long */
const FIRST_FILL_MS = 10;
/** the JSON tab shows this much of an object, then says it was cut */
const JSON_CUT_CHARACTERS = 2e5;
/** a query this long or longer opens the first rows it finds */
const AUTO_OPEN_QUERY_LENGTH = 2;
/** how many of the found rows a query opens */
const AUTO_OPEN_ROWS = 6;

/** what the object list needs */
export interface ListOptions {
  /** the extension's strings */
  t: Translate;
  /** aborted when the extension turns off */
  signal: AbortSignal;
  /** the tree's box (#btree) */
  box: HTMLElement;
  /** the view state it reads and changes */
  state: ViewState;
  /** the parsed file */
  bin: BinFile;
  /** builds the open objects' fields */
  tree: Tree;
  /** after the rows or the open objects change: how many rows there are now, and whether the button folds them */
  onCount: (rows: number, hasOpen: boolean) => void;
  /** after the selection changes, before the rows are patched */
  onSelect: () => void;
}

/** an object's fields, by its key */
type BodyOf = (key: string) => ComponentChildren;

/** the selected object, and whether it opens or folds */
interface Selection {
  key: string;
  open: boolean;
}

/** the object rows in the tree's box: draw, page, select, open and close */
export function createList({ t, signal, box, state, bin, tree, onCount, onSelect }: ListOptions) {
  let rows: Entry[] = bin.all;
  let shown = 0;
  let autoOpened = new Set<string>();
  const fillQueue: HTMLElement[] = [];
  const sentinel = document.createElement("div");
  sentinel.className = "bin-tree__sentinel";
  const observer = new IntersectionObserver(pageWhenNear, { rootMargin: SENTINEL_MARGIN });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  const bodyOf = (key: string) => tree.body(bin.byKey.get(key));
  /** more than one row is open, or the only one: "Collapse all" */
  const hasOpen = () =>
    rows.length === 1
      ? state.open.has(rows[0][0]) || autoOpened.has(rows[0][0])
      : state.open.size > 1;
  const count = () => onCount(rows.length, hasOpen());
  listenClicks(box, tree, select);

  return {
    draw,
    select,
    /** the rows a search found; a query of two letters or more opens the first six */
    show(found: Entry[], query: string) {
      rows = found;
      autoOpened = openedByQuery(found, query);
      draw();
    },
    /** open every row, or fold them all when hasOpen() */
    toggleAll() {
      state.open = new Set(hasOpen() ? [] : rows.map((entry) => entry[0]));
      autoOpened = new Set();
      draw();
    },
    /** page rows in until the one with key k is in the DOM, and return it */
    reveal(key: string) {
      showTo(rows.findIndex((entry) => entry[0] === key));
      return rowOf(box, key);
    },
  };

  function pageWhenNear(entries: IntersectionObserverEntry[]) {
    if (entries[0]?.isIntersecting) {
      page();
    }
  }

  /** the next rows before the sentinel, their open bodies queued to fill */
  function page() {
    if (state.tab !== "tree" || shown >= rows.length) {
      return;
    }
    const end = Math.min(rows.length, shown + PAGE_SIZE);
    sentinel.before(fragment(objectRows(rows.slice(shown, end), state, autoOpened)));
    shown = end;
    queueEmptyBodies(box, fillQueue, bodyOf);
  }

  function showTo(i: number) {
    while (shown <= i && shown < rows.length) {
      page();
    }
  }

  function draw() {
    count();
    fillQueue.length = 0;
    tree.reset();
    shown = 0;
    observer.disconnect();
    if (!rows.length) {
      box.replaceChildren(
        fragment(<div class="empty">{t("none", { q: state.query.trim() })}</div>),
      );
      return;
    }
    if (state.tab === "json") {
      showJson(box, bin.byKey.get(state.selected), t);
      return;
    }
    box.textContent = "";
    box.append(sentinel);
    page();
    observer.observe(sentinel);
  }

  /** select an object; clicking the selected one again folds it, `keep` forces it open */
  function select(key: string, scroll: boolean, keep = false) {
    const open = state.selected !== key || keep || !rowOf(box, key)?.classList.contains("is-open");
    state.selected = key;
    if (open) {
      state.open.add(key);
    } else {
      state.open.delete(key);
      autoOpened.delete(key);
    }

    pageAddress.write(`#${encodeURIComponent(key)}`);
    onSelect();
    if (state.tab === "json") {
      draw();
      return;
    }

    // patch the one row in place instead of re-rendering the list
    const i = rows.findIndex((entry) => entry[0] === key);
    if (i < 0) {
      return;
    }
    showTo(i);
    const row = patchSelectedRow(box, { key, open }, bodyOf);
    if (!row) {
      return;
    }

    count();
    if (scroll) {
      row.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }
}

/** a query of two letters or more opens the first six rows it found */
function openedByQuery(found: Entry[], query: string) {
  if (query.length < AUTO_OPEN_QUERY_LENGTH) {
    return new Set<string>();
  }
  return new Set(found.slice(0, AUTO_OPEN_ROWS).map((entry) => entry[0]));
}

/** a page of object rows, open as the view state or a search left them */
function objectRows(entries: Entry[], state: ViewState, autoOpened: Set<string>) {
  const query = state.query.trim();
  return entries.map(([key, object]) => (
    <ObjectRow
      name={key}
      type={String(object.__type ?? "")}
      open={state.open.has(key) || autoOpened.has(key)}
      selected={state.selected === key}
      query={query}
    />
  ));
}

/** queues the open rows' empty bodies; when none were queued it starts filling them at once, else
 *  the fill already running takes them */
function queueEmptyBodies(box: HTMLElement, queue: HTMLElement[], bodyOf: BodyOf) {
  const wasFilling = queue.length > 0;
  for (const fieldsBox of box.querySelectorAll<HTMLElement>(".bin-fields:empty")) {
    queue.push(fieldsBox);
  }
  if (!wasFilling) {
    fillBodies(queue, bodyOf, performance.now() + FIRST_FILL_MS);
  }
}

/** builds the queued bodies until the deadline, the rest in the next idle time */
function fillBodies(queue: HTMLElement[], bodyOf: BodyOf, until: number) {
  while (queue.length && performance.now() < until) {
    const fieldsBox = queue.shift() as HTMLElement;
    // replace, not append: a body still queued from the last page is queued again
    if (fieldsBox.isConnected) {
      fieldsBox.replaceChildren(fragment(bodyOf(fieldsBox.dataset.b || "")));
    }
  }
  if (queue.length) {
    inIdleTime((next) => fillBodies(queue, bodyOf, next));
  }
}

/** the JSON tab: the selected object's JSON, cut when it is very long */
function showJson(box: HTMLElement, object: BinObject | undefined, t: Translate) {
  let json = object ? JSON.stringify(object, null, 2) : "";
  const isCut = json.length > JSON_CUT_CHARACTERS;
  if (isCut) {
    json = `${json.slice(0, JSON_CUT_CHARACTERS)}\n…`;
  }
  box.replaceChildren(
    fragment(
      <>
        <JsonBlock src={json} />
        {isCut ? <p class="hint">{t("cut", { n: 200 })}</p> : null}
      </>,
    ),
  );
}

function rowOf(box: HTMLElement, key: string) {
  return box.querySelector<HTMLElement>(`.bin-object[data-k="${CSS.escape(key)}"]`);
}

/** the selected row marked (and no other), its fields added or removed as it opens or folds; null
 *  when the row is not drawn */
function patchSelectedRow(box: HTMLElement, { key, open }: Selection, bodyOf: BodyOf) {
  for (const selectedRow of box.querySelectorAll(".bin-object.is-selected")) {
    selectedRow.classList.remove("is-selected");
  }

  const row = rowOf(box, key);
  if (!row) {
    return null;
  }
  row.classList.add("is-selected");

  const nextElement = row.nextElementSibling;
  const hadFields = nextElement?.classList.contains("bin-fields");
  if (!open && hadFields) {
    nextElement?.remove();
  }
  if (open && !hadFields) {
    row.after(
      fragment(
        <div class="bin-fields" data-b={key}>
          {bodyOf(key)}
        </div>,
      ),
    );
  }

  row.classList.toggle("is-open", open);
  return row;
}

/** a click in the tree: "show more", a nested list or map, or an object row (links go their way) */
function listenClicks(
  box: HTMLElement,
  tree: Tree,
  select: (key: string, scroll: boolean) => void,
) {
  box.addEventListener("click", (e) => {
    const target = e.target as Element;
    if (target.closest("a")) {
      return;
    }
    const moreButton = target.closest<HTMLElement>("button.bin-line__more");
    if (moreButton) {
      showMore(moreButton, tree);
      return;
    }
    const container = target.closest<HTMLElement>(".bin-line--container");
    if (container) {
      toggleContainer(container, tree);
      return;
    }
    const objectRow = target.closest<HTMLElement>(".bin-object");
    if (objectRow) {
      select(objectRow.dataset.k || "", false);
    }
  });
}

/** "show more" gives way to the container's next children */
function showMore(moreButton: HTMLElement, tree: Tree) {
  const more = tree.more(+(moreButton.dataset.m || 0), +(moreButton.dataset.s || 0));
  moreButton.parentElement?.after(fragment(more));
  moreButton.parentElement?.remove();
}

/** a folded list or map builds its children; an open one drops them */
function toggleContainer(container: HTMLElement, tree: Tree) {
  const open = container.classList.toggle("is-open");
  if (open) {
    container.after(
      fragment(<div class="bin-group">{tree.open(+(container.dataset.n || 0))}</div>),
    );
  } else if (container.nextElementSibling?.classList.contains("bin-group")) {
    container.nextElementSibling.remove();
  }
}

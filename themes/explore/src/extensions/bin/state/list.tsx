// The object rows: paged in as a sentinel scrolls into view, their bodies filled in idle time. Only
// what is expanded is in the DOM, and a selection patches its row in place.
import { JsonBlock } from "../../../components/json-block";
import type { Translate } from "../../../lib/dict";
import { fragment } from "../../../lib/fragment";
import { inIdleTime } from "../../../lib/idle";
import { ObjectRow } from "../components/object-row";
import type { BinFile, Entry } from "./data";
import type { Tree } from "./tree";
import type { ViewState } from "./view";

const PAGE_SIZE = 80; // object rows appended per page

/** what the object list needs */
export interface ListOptions {
  /** the extension's strings */
  t: Translate;
  /** the tree's box (#btree) */
  box: HTMLElement;
  /** the view state it reads and changes */
  state: ViewState;
  /** the parsed file */
  bin: BinFile;
  /** builds the open objects' fields */
  tree: Tree;
  /** after the rows or the open objects change: how many rows there are now */
  onCount: (rows: number) => void;
  /** after the selection changes, before the rows are patched */
  onSelect: () => void;
}

/** the object rows in the tree's box: draw, page, select, open and close */
export function createList({ t, box, state, bin, tree, onCount, onSelect }: ListOptions) {
  let rows: Entry[] = bin.all;
  let shown = 0;
  let autoOpened = new Set<string>();
  const fillQueue: HTMLElement[] = [];
  const sentinel = document.createElement("div");
  sentinel.className = "bin-tree__sentinel";
  const observer = new IntersectionObserver((entries) => entries[0]?.isIntersecting && page(), {
    rootMargin: "600px",
  });
  const rowOf = (key: string) =>
    box.querySelector<HTMLElement>(`.bin-object[data-k="${CSS.escape(key)}"]`);
  const bodyOf = (key: string) => tree.body(bin.byKey.get(key));
  const count = () => onCount(rows.length);

  const fill = (until: number) => {
    while (fillQueue.length && performance.now() < until) {
      const fieldsBox = fillQueue.shift() as HTMLElement;
      // replace, not append: a body still queued from the last page is queued again
      if (fieldsBox.isConnected)
        fieldsBox.replaceChildren(fragment(bodyOf(fieldsBox.dataset.b || "")));
    }
    if (fillQueue.length) inIdleTime(fill);
  };
  function page() {
    if (state.tab !== "tree" || shown >= rows.length) return;
    const end = Math.min(rows.length, shown + PAGE_SIZE);
    const query = state.query.trim();
    sentinel.before(
      fragment(
        rows
          .slice(shown, end)
          .map(([key, object]) => (
            <ObjectRow
              name={key}
              type={String(object.__type ?? "")}
              open={state.open.has(key) || autoOpened.has(key)}
              selected={state.selected === key}
              query={query}
            />
          )),
      ),
    );
    shown = end;
    const queued = fillQueue.length;
    for (const fieldsBox of box.querySelectorAll<HTMLElement>(".bin-fields:empty"))
      fillQueue.push(fieldsBox);
    if (!queued) fill(performance.now() + 10);
  }
  const showTo = (i: number) => {
    while (shown <= i && shown < rows.length) page();
  };

  function draw() {
    count();
    fillQueue.length = 0;
    tree.reset();
    shown = 0;
    observer.disconnect();
    if (state.tab === "json") {
      const object = bin.byKey.get(state.selected);
      let json = object ? JSON.stringify(object, null, 2) : "";
      const isCut = json.length > 2e5;
      if (isCut) json = `${json.slice(0, 2e5)}\n…`;
      box.replaceChildren(
        fragment(
          <>
            <JsonBlock src={json} />
            {isCut ? <p class="hint">{t("cut", { n: 200 })}</p> : null}
          </>,
        ),
      );
      return;
    }
    if (!rows.length) {
      box.replaceChildren(
        fragment(<div class="empty">{t("none", { q: state.query.trim() })}</div>),
      );
      return;
    }
    box.textContent = "";
    box.append(sentinel);
    page();
    observer.observe(sentinel);
  }

  /** select an object; clicking the selected one again folds it, `keep` forces it open */
  const select = (key: string, scroll: boolean, keep = false) => {
    const shownRow = rowOf(key);
    const open = state.selected !== key || keep || !shownRow?.classList.contains("is-open");
    state.selected = key;
    open ? state.open.add(key) : state.open.delete(key);
    if (!open) autoOpened.delete(key);
    history.replaceState(history.state, "", `#${encodeURIComponent(key)}`);
    onSelect();
    if (state.tab === "json") return draw();
    // patch the one row in place instead of re-rendering the list
    const i = rows.findIndex((entry) => entry[0] === key);
    if (i < 0) return;
    showTo(i);
    for (const selectedRow of box.querySelectorAll(".bin-object.is-selected"))
      selectedRow.classList.remove("is-selected");
    const row = rowOf(key);
    if (!row) return;
    row.classList.add("is-selected");
    const nextElement = row.nextElementSibling;
    const hadFields = nextElement?.classList.contains("bin-fields");
    if (!open && hadFields) nextElement?.remove();
    if (open && !hadFields)
      row.after(
        fragment(
          <div class="bin-fields" data-b={key}>
            {bodyOf(key)}
          </div>,
        ),
      );
    row.classList.toggle("is-open", open);
    count();
    if (scroll) row.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  box.addEventListener("click", (e) => {
    const target = e.target as Element;
    if (target.closest("a")) return;
    const moreButton = target.closest<HTMLElement>("button.bin-line__more");
    if (moreButton) {
      const more = tree.more(+(moreButton.dataset.m || 0), +(moreButton.dataset.s || 0));
      moreButton.parentElement?.after(fragment(more));
      moreButton.parentElement?.remove();
      return;
    }
    const container = target.closest<HTMLElement>(".bin-line--container");
    if (container) {
      const open = container.classList.toggle("is-open");
      if (open) {
        container.after(
          fragment(<div class="bin-group">{tree.open(+(container.dataset.n || 0))}</div>),
        );
      } else if (container.nextElementSibling?.classList.contains("bin-group"))
        container.nextElementSibling.remove();
      return;
    }
    const objectRow = target.closest<HTMLElement>(".bin-object");
    if (objectRow) select(objectRow.dataset.k || "", false);
  });

  return {
    draw,
    select,
    /** the rows a search found; a query of two letters or more opens the first six */
    show(found: Entry[], query: string) {
      rows = found;
      autoOpened = new Set(query.length >= 2 ? found.slice(0, 6).map((entry) => entry[0]) : []);
      draw();
    },
    /** open every row, or fold them all when more than one is open */
    toggleAll() {
      state.open = state.open.size > 1 ? new Set() : new Set(rows.map((entry) => entry[0]));
      autoOpened = new Set();
      draw();
    },
    /** page rows in until the one with key k is in the DOM, and return it */
    reveal(key: string) {
      showTo(rows.findIndex((entry) => entry[0] === key));
      return rowOf(key);
    },
  };
}

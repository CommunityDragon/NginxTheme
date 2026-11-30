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

const PAGE = 80; // object rows appended per page

export interface ListOptions {
  t: Translate;
  /** the tree's box (#btree) */
  box: HTMLElement;
  state: ViewState;
  bin: BinFile;
  tree: Tree;
  /** after the rows or the open objects change: how many rows there are now */
  onCount: (rows: number) => void;
  /** after the selection changes, before the rows are patched */
  onSelect: () => void;
}

export function createList({ t, box, state: S, bin, tree, onCount, onSelect }: ListOptions) {
  let rows: Entry[] = bin.all;
  let shown = 0;
  let auto = new Set<string>();
  const fillQ: HTMLElement[] = [];
  const sentinel = document.createElement("div");
  sentinel.className = "bin-tree__sentinel";
  const io = new IntersectionObserver((es) => es[0]?.isIntersecting && page(), {
    rootMargin: "600px",
  });
  const rowOf = (k: string) =>
    box.querySelector<HTMLElement>(`.bin-object[data-k="${CSS.escape(k)}"]`);
  const body = (k: string) => tree.body(bin.byKey.get(k));
  const count = () => onCount(rows.length);

  const fill = (until: number) => {
    while (fillQ.length && performance.now() < until) {
      const el = fillQ.shift() as HTMLElement;
      // replace, not append: a body still queued from the last page is queued again
      if (el.isConnected) el.replaceChildren(fragment(body(el.dataset.b || "")));
    }
    if (fillQ.length) inIdleTime(fill);
  };
  function page() {
    if (S.tab !== "tree" || shown >= rows.length) return;
    const end = Math.min(rows.length, shown + PAGE);
    const q = S.q.trim();
    sentinel.before(
      fragment(
        rows
          .slice(shown, end)
          .map(([k, o]) => (
            <ObjectRow
              name={k}
              type={String(o.__type ?? "")}
              open={S.open.has(k) || auto.has(k)}
              selected={S.sel === k}
              query={q}
            />
          )),
      ),
    );
    shown = end;
    const was = fillQ.length;
    for (const el of box.querySelectorAll<HTMLElement>(".bin-fields:empty")) fillQ.push(el);
    if (!was) fill(performance.now() + 10);
  }
  const showTo = (i: number) => {
    while (shown <= i && shown < rows.length) page();
  };

  function draw() {
    count();
    fillQ.length = 0;
    tree.reset();
    shown = 0;
    io.disconnect();
    if (S.tab === "json") {
      const o = bin.byKey.get(S.sel);
      let s = o ? JSON.stringify(o, null, 2) : "";
      const cut = s.length > 2e5;
      if (cut) s = `${s.slice(0, 2e5)}\n…`;
      box.replaceChildren(
        fragment(
          <>
            <JsonBlock src={s} />
            {cut ? <p class="hint">{t("cut", { n: 200 })}</p> : null}
          </>,
        ),
      );
      return;
    }
    if (!rows.length) {
      box.replaceChildren(fragment(<div class="empty">{t("none", { q: S.q.trim() })}</div>));
      return;
    }
    box.textContent = "";
    box.append(sentinel);
    page();
    io.observe(sentinel);
  }

  /** select an object; clicking the selected one again folds it, `keep` forces it open */
  const select = (k: string, scroll: boolean, keep = false) => {
    const row0 = rowOf(k);
    const open = S.sel !== k || keep || !row0?.classList.contains("is-open");
    S.sel = k;
    open ? S.open.add(k) : S.open.delete(k);
    if (!open) auto.delete(k);
    history.replaceState(history.state, "", `#${encodeURIComponent(k)}`);
    onSelect();
    if (S.tab === "json") return draw();
    // patch the one row in place instead of re-rendering the list
    const i = rows.findIndex((r) => r[0] === k);
    if (i < 0) return;
    showTo(i);
    for (const el of box.querySelectorAll(".bin-object.is-selected"))
      el.classList.remove("is-selected");
    const row = rowOf(k);
    if (!row) return;
    row.classList.add("is-selected");
    const nx = row.nextElementSibling;
    const had = nx?.classList.contains("bin-fields");
    if (!open && had) nx?.remove();
    if (open && !had)
      row.after(
        fragment(
          <div class="bin-fields" data-b={k}>
            {body(k)}
          </div>,
        ),
      );
    row.classList.toggle("is-open", open);
    count();
    if (scroll) row.scrollIntoView({ block: "start", behavior: "smooth" });
  };

  box.addEventListener("click", (e) => {
    const el = e.target as Element;
    if (el.closest("a")) return;
    const m = el.closest<HTMLElement>("button.bin-line__more");
    if (m) {
      const more = tree.more(+(m.dataset.m || 0), +(m.dataset.s || 0));
      m.parentElement?.after(fragment(more));
      m.parentElement?.remove();
      return;
    }
    const c = el.closest<HTMLElement>(".bin-line--container");
    if (c) {
      const open = c.classList.toggle("is-open");
      if (open) {
        c.after(fragment(<div class="bin-group">{tree.open(+(c.dataset.n || 0))}</div>));
      } else if (c.nextElementSibling?.classList.contains("bin-group"))
        c.nextElementSibling.remove();
      return;
    }
    const r = el.closest<HTMLElement>(".bin-object");
    if (r) select(r.dataset.k || "", false);
  });

  return {
    draw,
    select,
    /** the rows a search found; a query of two letters or more opens the first six */
    show(found: Entry[], q: string) {
      rows = found;
      auto = new Set(q.length >= 2 ? found.slice(0, 6).map((e) => e[0]) : []);
      draw();
    },
    /** open every row, or fold them all when more than one is open */
    toggleAll() {
      S.open = S.open.size > 1 ? new Set() : new Set(rows.map((r) => r[0]));
      auto = new Set();
      draw();
    },
    /** page rows in until the one with key k is in the DOM, and return it */
    reveal(k: string) {
      showTo(rows.findIndex((r) => r[0] === k));
      return rowOf(k);
    },
  };
}

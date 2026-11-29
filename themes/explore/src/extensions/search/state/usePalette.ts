// The palette's controller: all its state, effects and handlers in one place. The components only
// draw what this returns. Hooks run in a fixed order below (effects depend on it); keep it.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { useText } from "../strings.ts";
import type { Row, SearchOpts } from "../types.ts";
import { copy } from "./copy.ts";
import { type Body, bodyOf, buildRows, errKey, status } from "./derive.ts";
import { send } from "./link.ts";
import { dec, normPrefix } from "./paths.ts";
import { loadRecent, remember, saveRecent } from "./recent.ts";
import { session } from "./session.ts";
import { useCut } from "./useCut.ts";
import { useMotion } from "./useMotion.ts";
import { useResults } from "./useResults.ts";

export function usePalette(o: SearchOpts, onClose: () => void) {
  const { tr, tn, pf } = useText(o);

  const prefix = normPrefix(o.patch, o.prefix);
  const [q, setQ] = useState(session.q);
  const [scope, setScope] = useState<"dir" | "all">(session.scope ?? "dir");
  /** the folder searched ("" = the whole patch) */
  const sc = prefix && scope === "dir" ? prefix : "";
  const [limit, setLimit] = useState(50);
  const [sel, setSel] = useState(0);
  const [copied, setCopied] = useState("");
  const [recent, setRecent] = useState(loadRecent);
  const [going, setGoing] = useState(false);
  const [slow, setSlow] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const inp = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const kbSel = useRef(false);
  const xy = useRef("");
  const tCopy = useRef(0);
  const focusIn = () => inp.current?.focus({ preventScroll: true });

  const { st, res, eq, stems, alt, setAlt, pinP } = useResults(
    o,
    { q, scope, sc, prefix, limit },
    () => clearTimeout(tCopy.current),
  );

  useLayoutEffect(() => {
    setSel(0);
    if (list.current) list.current.scrollTop = 0;
  }, [q, sc]);

  useCut(list);

  // reading the saved index takes a moment; say so only when it is not a moment
  const loading = !st || st.phase === "idb";
  useEffect(() => {
    if (!loading) return;
    const t = setTimeout(() => setSlow(true), 350);
    return () => clearTimeout(t);
  }, [loading]);

  // ---- rows: results, or recents when the box is empty
  const empty = !q.trim();
  const { rows, nRecentQ } = buildRows(o.patch, empty, recent, res);
  const n = rows.length;
  const cur = useMotion(rows, res, empty, sel, setSel, list);
  pinP.current = !empty && res && cur > 0 ? res.items[cur]?.p || "" : "";

  const phase = st?.phase;
  const ready = phase === "ready";
  const dl = phase === "net";
  const errK = errKey(st);
  const canMore =
    !empty && !!res && res.fin && res.total > res.items.length && limit < 1000;
  // these results answer what is in the field (or the shorter form searched for it)
  const now = !empty && res?.q === eq;
  const none = now && !!res && res.fin && !res.items.length;
  // 404: nothing for the missing name yet, a shorter form of it is next
  const nextAlt =
    none && o.q && q === o.q ? (stems[stems.indexOf(alt) + 1] ?? "") : "";
  useLayoutEffect(() => {
    if (nextAlt) setAlt(nextAlt);
  }, [nextAlt]);
  const near = eq !== q && now && !!res?.items.length;

  /** keep el in view inside the result list (never scrolls the page) */
  const keep = (el: HTMLElement | null | undefined, top?: boolean) => {
    const box = list.current;
    if (!box || !el || !box.contains(el)) return;
    const a = top ? 0 : el.offsetTop - 8;
    const b = el.offsetTop + el.offsetHeight + 8;
    if (a < box.scrollTop) box.scrollTop = a;
    else if (b > box.scrollTop + box.clientHeight)
      box.scrollTop = b - box.clientHeight;
  };
  useLayoutEffect(() => {
    if (!kbSel.current || cur < 0) return;
    kbSel.current = false;
    keep(list.current?.querySelector<HTMLElement>(`#cds-o${cur}`), cur === 0);
  }, [cur, n]);

  // ---- actions
  const samePath = (u: URL) => dec(u.pathname) === dec(location.pathname);
  const go = (r: Row, tab: boolean) => {
    if (r.q !== undefined) {
      setQ(r.q);
      setLimit(50);
      focusIn();
      return;
    }
    remember(q, r.url);
    if (tab) {
      window.open(r.url, "_blank", "noopener");
      return;
    }
    const u = new URL(r.view, location.href);
    if (samePath(u)) {
      // this folder: the details panel picks the file up from the hash
      onClose();
      if (u.hash && u.hash !== location.hash) location.hash = u.hash;
    } else if (r.view === r.url && !r.url.endsWith("/")) {
      onClose();
      location.assign(r.url);
    } else {
      // another explore page: stay up (with a busy bar) until it replaces this one
      setGoing(true);
      location.assign(r.view);
    }
  };
  const doCopy = (r: Row) => {
    if (!r.url) return;
    copy(location.origin + r.url);
    setCopied(r.url);
    clearTimeout(tCopy.current);
    tCopy.current = window.setTimeout(() => setCopied(""), 1600);
  };

  const onKey = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.isComposing || e.keyCode === 229) return;
    const tg = e.target as HTMLElement;
    const inInp = tg === inp.current;
    if (k === "Tab") {
      e.preventDefault();
      if (inInp && prefix && !e.shiftKey) {
        setScope((s) => (s === "dir" ? "all" : "dir"));
        return;
      }
      // focus stays inside: the field and the visible buttons, in order
      const f = [
        ...(root.current?.querySelectorAll<HTMLElement>("input,button") ?? []),
      ].filter((x) => x.tabIndex >= 0 && x.getClientRects().length);
      const nx =
        f[(f.indexOf(tg) + (e.shiftKey ? -1 : 1) + f.length) % f.length];
      nx?.focus({ preventScroll: true });
      keep(nx);
      return;
    }
    const edge = k === "Home" || k === "End";
    if (
      k === "ArrowDown" ||
      k === "ArrowUp" ||
      k === "PageDown" ||
      k === "PageUp" ||
      (edge && (e.ctrlKey || e.metaKey || !inInp || empty))
    ) {
      e.preventDefault();
      if (!n) return;
      let i = 0;
      if (k === "End") i = n - 1;
      else if (k === "PageDown") i = Math.min(n - 1, cur + 8);
      else if (k === "PageUp") i = Math.max(0, cur - 8);
      else if (k === "ArrowUp") i = cur <= 0 ? n - 1 : cur - 1;
      else if (k === "ArrowDown") {
        if (cur < n - 1) i = cur + 1;
        else if (canMore) {
          setLimit((l) => l + 100);
          i = n;
        }
      }
      kbSel.current = true;
      setSel(i);
      if (!inInp) focusIn();
      return;
    }
    if (k === "Enter" && inInp) {
      e.preventDefault();
      const r = rows[cur];
      if (!r) return;
      if (e.shiftKey) doCopy(r);
      else go(r, e.ctrlKey || e.metaKey);
    }
  };
  // presses inside never take focus from the field (taps on rows and buttons still click)
  const onDown = (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t === inp.current) return;
    if (t === list.current && e.offsetX >= t.clientWidth) return; // its scroll bar
    e.preventDefault();
  };

  const facts = {
    errK,
    n,
    empty,
    now,
    none,
    nextAlt,
    ready,
    dl,
    loading,
    slow,
    res,
  };
  const { stat, live } = status({ ...facts, near, eq, q, copied }, tr, tn);
  const pct = dl && st && st.pct >= 0 ? st.pct : -1;

  return {
    tr,
    pf,
    root,
    inp,
    list,
    onKey,
    onDown,
    // the field
    q,
    onType: (v: string) => {
      setQ(v);
      setLimit(50);
    },
    // the loading bar under it
    dl,
    going,
    pct,
    // the scope row
    prefix,
    sc,
    pickScope: (s: "dir" | "all") => {
      setScope(s);
      focusIn();
    },
    // the list
    body: bodyOf(facts) as Body,
    rows,
    nRecentQ,
    cur,
    n,
    copied,
    empty,
    res,
    near,
    eq,
    canMore,
    errK,
    canRetry: st?.err !== "missing",
    scoped: !!sc && !empty,
    folderFound: !!sc && !!res?.found,
    noFolder: !!sc && !!res && !res.found && !res.wait,
    more: () => {
      setLimit((l) => l + 100);
      focusIn();
    },
    clear: () => {
      saveRecent({ q: [], f: [] });
      setRecent({ q: [], f: [] });
      focusIn();
    },
    retry: () => {
      send({ t: "retry" });
      focusIn();
    },
    rowMove: (i: number, e: MouseEvent) => {
      // only a real move: the list scrolling under a resting pointer is not a choice
      const p = `${e.screenX},${e.screenY}`;
      if (p === xy.current) return;
      xy.current = p;
      kbSel.current = false;
      if (i !== cur) setSel(i);
    },
    rowClick: (r: Row, e: MouseEvent) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) {
        if (r.url) remember(q, r.url);
        return; // the browser opens it in a new tab or window
      }
      e.preventDefault();
      go(r, false);
    },
    rowAux: (r: Row) => r.url && remember(q, r.url),
    rowCopy: doCopy,
    // the footer
    stat,
    live,
    anyUrl: rows.some((x) => x.url),
  };
}

export type PaletteState = ReturnType<typeof usePalette>;

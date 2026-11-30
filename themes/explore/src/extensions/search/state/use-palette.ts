// The palette's controller: all its state, effects and handlers in one place. The components only
// draw what this returns. Hooks run in a fixed order below (effects depend on it); keep it. The
// keys are ./keyboard.ts, what choosing a row does ./actions.ts.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { rowActions } from "./actions";
import { type Body, bodyOf, buildRows, errKey, status } from "./derive";
import { keepInView, keyHandler } from "./keyboard";
import { send } from "./link";
import { normPrefix } from "./paths";
import { loadRecent, saveRecent } from "./recent";
import { session } from "./session";
import { useText } from "./strings";
import type { SearchOpts } from "./types";
import { useCut } from "./use-cut";
import { useMotion } from "./use-motion";
import { useResults } from "./use-results";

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
  pinP.current = !empty && res && cur > 0 ? res.items[cur]?.path || "" : "";

  const phase = st?.phase;
  const ready = phase === "ready";
  const dl = phase === "net";
  const errK = errKey(st);
  const canMore = !empty && !!res && res.fin && res.total > res.items.length && limit < 1000;
  // these results answer what is in the field (or the shorter form searched for it)
  const now = !empty && res?.q === eq;
  const none = now && !!res && res.fin && !res.items.length;
  // 404: nothing for the missing name yet, a shorter form of it is next
  const nextAlt = none && o.q && q === o.q ? (stems[stems.indexOf(alt) + 1] ?? "") : "";
  useLayoutEffect(() => {
    if (nextAlt) setAlt(nextAlt);
  }, [nextAlt]);
  const near = eq !== q && now && !!res?.items.length;

  /** keep el in view inside the result list (never scrolls the page) */
  const keep = (el: HTMLElement | null | undefined, top?: boolean) =>
    keepInView(list.current, el, top);
  useLayoutEffect(() => {
    if (!kbSel.current || cur < 0) return;
    kbSel.current = false;
    keep(list.current?.querySelector<HTMLElement>(`#cds-o${cur}`), cur === 0);
  }, [cur, n]);

  // ---- actions
  const { go, doCopy, rowClick, rowAux } = rowActions({
    q,
    setQ,
    setLimit,
    setGoing,
    setCopied,
    copyTimer: tCopy,
    focusIn,
    onClose,
  });
  const onKey = keyHandler({
    root,
    inp,
    prefix,
    setScope,
    rows,
    cur,
    empty,
    canMore,
    setLimit,
    setSel,
    kbSel,
    keep,
    focusIn,
    onClose,
    go,
    doCopy,
  });
  // presses inside never take focus from the field (taps on rows and buttons still click)
  const onDown = (e: MouseEvent) => {
    const t = e.target as HTMLElement;
    if (t === inp.current) return;
    if (t === list.current && e.offsetX >= t.clientWidth) return; // its scroll bar
    e.preventDefault();
  };

  const facts = { errK, n, empty, now, none, nextAlt, ready, dl, loading, slow, res };
  const { stat, live } = status({ ...facts, near, eq, q, copied }, tr, tn);
  const pct = dl && st && st.progress >= 0 ? st.progress : -1;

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
    canRetry: st?.error !== "missing",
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
      send({ type: "retry" });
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
    rowClick,
    rowAux,
    rowCopy: doCopy,
    // the footer
    stat,
    live,
    anyUrl: rows.some((x) => x.url),
  };
}

export type PaletteState = ReturnType<typeof usePalette>;

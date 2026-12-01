// The palette's controller: all its state, effects and handlers in one place. The components only
// draw what this returns. Hooks run in a fixed order below (effects depend on it); keep it. The
// keys are ./keyboard.ts, what choosing a row does ./actions.ts.
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { rowActions } from "./actions";
import { type Body, bodyOf, buildRows, errorKeyOf, status } from "./derive";
import { keepInView, keyHandler } from "./keyboard";
import { send } from "./link";
import { normalizePrefix } from "./paths";
import { loadRecent, saveRecent } from "./recent";
import { session } from "./session";
import { useText } from "./strings";
import type { SearchOpts } from "./types";
import { useCut } from "./use-cut";
import { useMotion } from "./use-motion";
import { useResults } from "./use-results";

/** the palette's state and handlers for opts; onClose closes it */
export function usePalette(opts: SearchOpts, onClose: () => void) {
  const { tr: translate, tn, percentFormat } = useText(opts);

  const prefix = normalizePrefix(opts.patch, opts.prefix);
  const [query, setQuery] = useState(session.query);
  const [scope, setScope] = useState<"dir" | "all">(session.scope ?? "dir");
  /** the folder searched ("" = the whole patch) */
  const searchedFolder = prefix && scope === "dir" ? prefix : "";
  const [limit, setLimit] = useState(50);
  const [selection, setSelection] = useState(0);
  const [copied, setCopied] = useState("");
  const [recent, setRecent] = useState(loadRecent);
  const [going, setGoing] = useState(false);
  const [slow, setSlow] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const movedByKeys = useRef(false);
  const lastPointer = useRef("");
  const copyTimer = useRef(0);
  const focusIn = () => input.current?.focus({ preventScroll: true });

  const { loadStatus, results, searchedText, stems, shorterForm, setShorterForm, chosenPath } =
    useResults(opts, { query, scope, folder: searchedFolder, prefix, limit }, () =>
      clearTimeout(copyTimer.current),
    );

  useLayoutEffect(() => {
    setSelection(0);
    if (list.current) list.current.scrollTop = 0;
  }, [query, searchedFolder]);

  useCut(list);

  // reading the saved index takes a moment; say so only when it is not a moment
  const loading = !loadStatus || loadStatus.phase === "idb";
  useEffect(() => {
    if (!loading) return;
    const timer = setTimeout(() => setSlow(true), 350);
    return () => clearTimeout(timer);
  }, [loading]);

  // ---- rows: results, or recents when the box is empty
  const empty = !query.trim();
  const { rows, recentSearchCount } = buildRows(opts.patch, { empty, recent, results });
  const rowCount = rows.length;
  const chosen = useMotion({ rows, results, empty, selection, setSelection, list });
  chosenPath.current = !empty && results && chosen > 0 ? results.items[chosen]?.path || "" : "";

  const phase = loadStatus?.phase;
  const ready = phase === "ready";
  const downloading = phase === "net";
  const errorKey = errorKeyOf(loadStatus);
  const canShowMore =
    !empty && !!results && results.isFinal && results.total > results.items.length && limit < 1000;
  // these results answer what is in the field (or the shorter form searched for it)
  const now = !empty && results?.query === searchedText;
  const none = now && !!results && results.isFinal && !results.items.length;
  // 404: nothing for the missing name yet, a shorter form of it is next
  const nextShorterForm =
    none && opts.query && query === opts.query ? (stems[stems.indexOf(shorterForm) + 1] ?? "") : "";
  useLayoutEffect(() => {
    if (nextShorterForm) setShorterForm(nextShorterForm);
  }, [nextShorterForm]);
  const near = searchedText !== query && now && !!results?.items.length;

  /** keep an element in view inside the result list (never scrolls the page) */
  const keep = (element: HTMLElement | null | undefined, top?: boolean) =>
    keepInView(list.current, element, top);
  useLayoutEffect(() => {
    if (!movedByKeys.current || chosen < 0) return;
    movedByKeys.current = false;
    keep(list.current?.querySelector<HTMLElement>(`#cds-o${chosen}`), chosen === 0);
  }, [chosen, rowCount]);

  // ---- actions
  const { go, doCopy, rowClick, rowAux } = rowActions({
    query,
    setQuery,
    setLimit,
    setGoing,
    setCopied,
    copyTimer,
    focusIn,
    onClose,
  });
  const onKey = keyHandler({
    root,
    input,
    prefix,
    setScope,
    rows,
    chosen,
    empty,
    canShowMore,
    askMore: () => setLimit((previous) => previous + 100),
    setSelection,
    movedByKeys,
    keep,
    focusIn,
    onClose,
    go,
    doCopy,
  });
  // presses inside never take focus from the field (taps on rows and buttons still click)
  const onMouseDown = (e: MouseEvent) => {
    const target = e.target as HTMLElement;
    if (target === input.current) return;
    if (target === list.current && e.offsetX >= target.clientWidth) return; // its scroll bar
    e.preventDefault();
  };

  const facts = {
    errorKey,
    rowCount,
    empty,
    now,
    none,
    nextShorterForm,
    ready,
    downloading,
    loading,
    slow,
    results,
  };
  const { countText, announcement } = status(
    { ...facts, near, searchedText, query, copied },
    translate,
    tn,
  );
  const progress = downloading && loadStatus && loadStatus.progress >= 0 ? loadStatus.progress : -1;

  return {
    tr: translate,
    percentFormat,
    root,
    input,
    list,
    onKey,
    onMouseDown,
    // the field
    query,
    onType: (text: string) => {
      setQuery(text);
      setLimit(50);
    },
    // the loading bar under it
    downloading,
    going,
    progress,
    // the scope row
    prefix,
    searchedFolder,
    pickScope: (choice: "dir" | "all") => {
      setScope(choice);
      focusIn();
    },
    // the list
    body: bodyOf(facts) as Body,
    rows,
    recentSearchCount,
    chosen,
    rowCount,
    copied,
    empty,
    results,
    near,
    searchedText,
    canShowMore,
    errorKey,
    canRetry: loadStatus?.error !== "missing",
    scoped: !!searchedFolder && !empty,
    folderFound: !!searchedFolder && !!results?.found,
    noFolder: !!searchedFolder && !!results && !results.found && !results.wait,
    more: () => {
      setLimit((previous) => previous + 100);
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
    rowMove: (index: number, e: MouseEvent) => {
      // only a real move: the list scrolling under a resting pointer is not a choice
      const pointer = `${e.screenX},${e.screenY}`;
      if (pointer === lastPointer.current) return;
      lastPointer.current = pointer;
      movedByKeys.current = false;
      if (index !== chosen) setSelection(index);
    },
    rowClick,
    rowAux,
    rowCopy: doCopy,
    // the footer
    countText,
    announcement,
    anyUrl: rows.some((row) => row.url),
  };
}

/** what usePalette returns: everything the palette's components draw from */
export type PaletteState = ReturnType<typeof usePalette>;

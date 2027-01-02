// The palette's controller: it composes the hooks that hold the state (use-query, use-results,
// use-selection, use-copy-feedback, use-leaving, use-cut, use-motion) and returns what the
// components draw. The hooks run in a fixed order below (effects depend on it); keep it. The keys
// are ./keyboard.ts, what choosing a row does ./actions.ts, the pure part ./derive.ts.
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { findUrl } from "../../../lib/find-url";
import { insideUrl } from "../../../lib/inside-url";
import { hasNumbers } from "../../../lib/numbers-url";
import { hasCards } from "../../../lib/runeterra";
import { hasSkins } from "../../../lib/skins";
import { hasFighters } from "../../../lib/two-xko";
import { hasAgents } from "../../../lib/valorant";
import { rowActions } from "./actions";
import {
  bodyOf,
  buildRows,
  chosenPathOf,
  isLoading,
  type PaletteFacts,
  paletteFacts,
  status,
} from "./derive";
import { type KeyContext, keyHandler } from "./keyboard";
import { send } from "./link";
import { lists } from "./name-lists";
import { isSet } from "./pages";
import { pastedPath } from "./pasted";
import { normalizePrefix } from "./paths";
import { loadRecent, type Recent, saveRecent } from "./recent";
import { useText } from "./strings";
import { nearestThing } from "./things";
import type { Row, SearchOpts, ShownResults } from "./types";
import { useCopyFeedback } from "./use-copy-feedback";
import { useCut } from "./use-cut";
import { useIdThing } from "./use-id-thing";
import { useLeaving } from "./use-leaving";
import { useMotion } from "./use-motion";
import { usePicture } from "./use-picture";
import { useQuery } from "./use-query";
import { useResults } from "./use-results";
import { useChosenInView, useSelection } from "./use-selection";
import { useThings } from "./use-things";

/** the palette's state and handlers for opts; onClose closes it */
export function usePalette(opts: SearchOpts, onClose: () => void) {
  const translation = useText(opts);
  const prefix = normalizePrefix(opts.patch, opts.prefix);
  const question = useQuery();
  // a pasted path starts at the patch, whatever folder is open, and an id is one of the whole patch
  const pasted = pastedPath(question.query);
  const asked = pasted || question.query;
  const idThing = useIdThing(opts.patch, question.query);
  /** the folder searched ("" = the whole patch) */
  const isInFolder = prefix !== "" && question.scope === "dir" && !pasted && !idThing.isId;
  const searchedFolder = isInFolder ? prefix : "";
  const copyFeedback = useCopyFeedback();
  const [recent, setRecent] = useState(loadRecent);
  const elements = useElements();
  const answer = useResults(
    opts,
    { ...question, asked, folder: searchedFolder, prefix },
    copyFeedback.stop,
  );
  const selection = useSelection(elements.list, question.query, searchedFolder);
  useCut(elements.list);
  const leaving = useLeaving(isLoading(answer.loadStatus) || idThing.isFinding);

  // the rows: things found by name and files, or recents when the field is empty
  const empty = question.query.trim() === "";
  const { results } = answer;
  const isWholePatch = searchedFolder === "";
  const things = useThings(
    {
      patch: opts.patch,
      text: isWholePatch ? asked : "",
      hasFiles: results?.query === asked && results.items.length > 0,
      withId: idThing.thing,
    },
    translation.tr,
  );
  const { rows, recentSearchCount } = buildRows(opts.patch, { empty, recent, things, results });
  const chosen = useMotion({ rows, results, empty, selection, list: elements.list });
  answer.chosenPath.current = chosenPathOf(results, chosen - things.length, empty);
  const placeholder = isWholePatch ? placeholderFor(opts.patch) : "palette.placeholder";
  const facts = paletteFacts({
    ...answer,
    query: asked,
    empty,
    rowCount: rows.length,
    thingCount: things.length,
    slow: leaving.slow,
    isFindingId: idThing.isFinding,
    hasIdFailed: idThing.hasFailed,
    canAskMore: question.canAskMore,
  });
  useNextShorterForm(facts.nextShorterForm, answer.setShorterForm);
  useChosenInView(selection, chosen, rows.length);

  const findPage = findUrl(opts.patch);
  const picture = usePicture(findPage ? opts.onPicture : undefined, onClose);

  return paletteState({
    navigate: opts.navigate,
    translation,
    onClose,
    prefix,
    searchedFolder,
    elements,
    question,
    answer,
    idThing,
    selection,
    copyFeedback,
    leaving,
    setRecent,
    rows,
    recentSearchCount,
    chosen,
    facts,
    placeholder,
    nearest: isWholePatch && hasNoRows(facts) ? nearestIn(opts.patch, asked) : "",
    thingsTitle: thingsTitleFor(opts.patch, things),
    insideUrl: insideUrl(opts.patch, question.query),
    picture,
    findUrl: findPage,
    findWordsUrl: isDescription(question.query) ? findUrl(opts.patch, question.query) : "",
  });
}

/** nothing is found, or not yet: the names are there long before the list of all files */
const hasNoRows = (facts: PaletteFacts) => ["none", "dl"].includes(bodyOf(facts) ?? "");

/** a champion, an item or the like with nearly that name, "" for none */
function nearestIn(patch: string, text: string) {
  const names = lists.get(patch);
  return names ? nearestThing(names, text) : "";
}

/** letters before some words can say what a picture looks like */
const ENOUGH_LETTERS = 3;

/** words about a picture, and no path, ending or pattern of file names */
function isDescription(query: string) {
  return query.trim().length >= ENOUGH_LETTERS && !/[/\\*._]/.test(query);
}

/** what the field says can be found in the whole patch */
function placeholderFor(patch: string) {
  if (hasCards(patch)) {
    return "palette.placeholderCards";
  }
  if (hasFighters(patch)) {
    return "palette.placeholderFighters";
  }
  if (hasAgents(patch)) {
    return "palette.placeholderAgents";
  }
  if (hasNumbers(patch)) {
    return "palette.placeholderNames";
  }
  return hasSkins(patch) ? "palette.placeholderSkins" : "palette.placeholder";
}

/** the name of the page that the things found by name are on: some games have two, and the first one counts */
function thingsTitleFor(patch: string, [first]: Row[]) {
  if (first?.isCollected) {
    return isSet(patch) ? "tools.collection" : "tools.skins";
  }
  if (hasCards(patch)) {
    return "tools.cards";
  }
  if (hasAgents(patch)) {
    return "tools.agents";
  }
  return hasFighters(patch) ? "tools.fighters" : "tools.numbers";
}

/** the dialog, its field and its result list; focusIn puts focus back in the field */
function useElements() {
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const focusIn = () => input.current?.focus({ preventScroll: true });
  return { root, input, list, focusIn };
}

/** the palette's elements, as useElements returns them */
type Elements = ReturnType<typeof useElements>;

/** 404: nothing for the missing name yet, so the next shorter form of it is searched */
function useNextShorterForm(nextShorterForm: string, setShorterForm: (text: string) => void) {
  useLayoutEffect(() => {
    if (nextShorterForm !== "") {
      setShorterForm(nextShorterForm);
    }
  }, [nextShorterForm]);
}

/** what usePalette composed */
interface Composed {
  translation: ReturnType<typeof useText>;
  navigate: SearchOpts["navigate"];
  onClose: () => void;
  /** the folder searched from ("" at the patch root) */
  prefix: string;
  /** the folder searched ("" = the whole patch) */
  searchedFolder: string;
  elements: Elements;
  question: ReturnType<typeof useQuery>;
  answer: ReturnType<typeof useResults>;
  idThing: ReturnType<typeof useIdThing>;
  selection: ReturnType<typeof useSelection>;
  copyFeedback: ReturnType<typeof useCopyFeedback>;
  leaving: ReturnType<typeof useLeaving>;
  setRecent: (recent: Recent) => void;
  rows: Row[];
  /** how many of the rows are recent searches */
  recentSearchCount: number;
  chosen: number;
  facts: PaletteFacts;
  /** a name that is nearly what was typed, when nothing is found; "" for none */
  nearest: string;
  /** the key of what the empty field says */
  placeholder: string;
  /** over the things found by name */
  thingsTitle: string;
  /** the same text searched inside the files; "" where that is not possible */
  insideUrl: string;
  /** what a picture that is pasted or dropped does */
  picture: ReturnType<typeof usePicture>;
  /** the page that finds a picture, "" when it is turned off; and the same for the words in the field, "" when they
   *  do not say what one looks like */
  findUrl: string;
  findWordsUrl: string;
}

/** everything the palette's components draw from, and their handlers */
function paletteState(palette: Composed) {
  const { translation, elements, question, answer, copyFeedback, rows, chosen, facts } = palette;
  const { focusIn } = elements;
  const isFolderSearch = palette.searchedFolder !== "";

  const actions = rowActions({
    query: question.query,
    askFor: question.askFor,
    navigate: palette.navigate,
    setGoing: palette.leaving.setGoing,
    markCopied: copyFeedback.mark,
    focusIn,
    onClose: palette.onClose,
  });

  const { countText, announcement } = status(
    {
      ...facts,
      searchedText: answer.searchedText,
      query: question.query,
      copied: copyFeedback.copied,
    },
    translation.tr,
    translation.tn,
  );

  return {
    tr: translation.tr,
    percentFormat: translation.percentFormat,
    root: elements.root,
    input: elements.input,
    list: elements.list,
    onKey: keyHandler(keyContext(palette, actions)),
    onMouseDown: (e: MouseEvent) => keepFocusInField(e, elements),
    // the field
    query: question.query,
    placeholder: palette.placeholder,
    onType: question.askFor,
    // the loading bar under it
    downloading: facts.downloading,
    going: palette.leaving.going,
    progress: facts.progress,
    // the scope row
    prefix: palette.prefix,
    searchedFolder: palette.searchedFolder,
    pickScope: (choice: "dir" | "all") => {
      question.setScope(choice);
      focusIn();
    },
    insideUrl: palette.insideUrl,
    picture: palette.picture,
    findUrl: palette.findUrl,
    findWordsUrl: palette.findWordsUrl,
    // the list
    body: bodyOf(facts),
    rows,
    recentSearchCount: palette.recentSearchCount,
    chosen,
    rowCount: facts.rowCount,
    thingCount: facts.thingCount,
    thingsTitle: palette.thingsTitle,
    nearest: palette.nearest,
    copied: copyFeedback.copied,
    empty: facts.empty,
    results: facts.results,
    near: facts.near,
    searchedText: answer.searchedText,
    canShowMore: facts.canShowMore,
    errorKey: facts.errorKey,
    canRetry: facts.canRetry,
    scoped: isFolderSearch && !facts.empty,
    folderFound: isFolderSearch && facts.results?.found === true,
    noFolder: isFolderSearch && isFolderMissing(facts.results),
    more: () => {
      question.askMore();
      focusIn();
    },
    clear: () => {
      saveRecent({ q: [], f: [] });
      palette.setRecent({ q: [], f: [] });
      focusIn();
    },
    retry: () => {
      send({ type: "retry" });
      palette.idThing.again();
      focusIn();
    },
    rowMove: (index: number, e: MouseEvent) => palette.selection.pointAt(index, e, chosen),
    rowClick: actions.rowClick,
    rowAux: actions.rowAux,
    rowCopy: actions.doCopy,
    // the footer
    countText,
    announcement,
    anyUrl: rows.some((row) => row.url),
  };
}

/** what the keys work on */
function keyContext(palette: Composed, actions: ReturnType<typeof rowActions>): KeyContext {
  const { elements, question, selection, facts } = palette;
  return {
    root: elements.root,
    input: elements.input,
    prefix: palette.prefix,
    setScope: question.setScope,
    rows: palette.rows,
    chosen: palette.chosen,
    empty: facts.empty,
    canShowMore: facts.canShowMore,
    askMore: question.askMore,
    chooseByKeys: selection.chooseByKeys,
    keep: selection.keep,
    focusIn: elements.focusIn,
    onClose: palette.onClose,
    go: actions.go,
    doCopy: actions.doCopy,
  };
}

/** presses inside never take focus from the field (taps on rows and buttons still click) */
function keepFocusInField(e: MouseEvent, { input, list }: Elements) {
  const target = e.target as HTMLElement;
  const isOnScrollBar = target === list.current && e.offsetX >= target.clientWidth;
  if (target === input.current || isOnScrollBar) {
    return;
  }
  e.preventDefault();
}

/** the folder searched is not in the list (and the list is not still on its way to it) */
function isFolderMissing(results: ShownResults | null) {
  return results !== null && !results.found && !results.wait;
}

/** what usePalette returns: everything the palette's components draw from */
export type PaletteState = ReturnType<typeof usePalette>;

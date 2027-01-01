// The page's state as signals: which list or thing shows, the filters, and what the files have about it.
import { computed } from "@preact/signals";
import type { ListPicks } from "../../../lib/list-pages";
import { createListState, type ListStatus } from "../../../lib/list-state";
import { hasAgents, hasPictures } from "../../../lib/valorant";
import { createVersionChoice } from "../../../lib/version-choice";
import type { ViewSubject } from "../../../lib/view-subject";
import {
  addressOf,
  FILTERS,
  type Filters,
  isOverview,
  isSheet,
  KINDS,
  type Kind,
  PARAMETERS,
  placeInAddress,
  TABS,
  type Tab,
  tabOf,
} from "./address";
import type { Lists } from "./files";
import { createIdSearch, type IdResult } from "./id-search";
import { createLibrary } from "./library";
import { entriesOf, filesOf, filesOfPage, type Group, groupsOf } from "./lists";
import { createMatchFiles } from "./match-files";
import { patchLabel } from "./patches";
import { hasKind } from "./versions";

export type AgentsState = ReturnType<typeof createAgents>;

/** everything of a version ("val/latest") */
export function createAgents(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const isThere = (kind: Kind) => isOverview(kind) || isSheet(kind) || hasKind(version, kind);
  const ids = createIdSearch(library, ended);

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf },
      parameters: PARAMETERS,
      search: { version, locale: library.locale },
      subjectOf: sheetSubject,
      filters: FILTERS,
      filesOf: (kind) => filesOf(kind).filter(library.has),
      filesOfPage: (kind) => filesOfPage(kind).filter(library.has),
      entriesOf: (kind) => entriesOf(library, kind),
      // an id finds what it belongs to, whichever list shows
      groupsOf: (entries, place) =>
        ids.result.value ? groupsWith(ids.result.value) : groupsOf(entries, place),
    },
    ended,
  );
  ids.follow(list.text);
  const match = createMatchFiles(version, list.picks, ended);

  const status = computed(
    (): ListStatus => (list.status.value === "done" ? match.matchStatus.value : list.status.value),
  );
  /** some lists are only in the files with the rules of a match */
  const isListFailed = computed(() => {
    const isNowhere = status.value === "failed" || status.value === "none";
    return list.isListFailed.value || (isNowhere && list.picks.value.key === "");
  });
  function again() {
    list.again();
    match.wantMatchFiles();
  }

  // a list that only newer versions have: the one it is under has the others
  const { kind: asked, key } = list.picks.peek();
  if (key === "" && !isThere(asked)) {
    list.correct({ kind: tabOf(asked), key });
  }

  /** the version has nothing of the list that shows */
  const isMissing = computed(() => {
    const kind = list.list.value;
    if (kind === "numbers") {
      return list.isListed.value && library.lists.weapons.value.every(({ stats }) => !stats);
    }
    if (isOverview(kind) || isSheet(kind)) {
      return false;
    }
    return !library.has(kind) || (list.isListed.value && library.lists[kind].value.length === 0);
  });

  return {
    ...library,
    ...list,
    ...match,
    status,
    isListFailed,
    again,
    isMissing,
    ...createVersionChoice(version, hasAgents, list.writeAddress, ended),
    /** older versions have only names and texts */
    hasPictures: hasPictures(version),
    hasKind: isThere,
    /** what the id in the filter belongs to, undefined for any other text */
    idResult: ids.result,
    /** looks for it once more */
    findIdAgain: ids.again,
    /** the lists under a name on top that the version has; that of the skins is one of three */
    listsOf: (tab: Tab): Kind[] =>
      tab === "skins" ? [tab, ...TABS.skins] : TABS[tab].filter(isThere),
  };
}

/** a page of numbers has a title of its own, and that of a version the version in it */
function sheetSubject({ kind, key }: ListPicks<Kind>): ViewSubject | undefined {
  if (!isSheet(kind)) {
    return undefined;
  }
  return key === ""
    ? { name: "", params: { show: kind }, page: kind }
    : { name: patchLabel(key), params: { patch: key }, page: "patch" };
}

/** the one thing that an id leads to */
const groupsWith = (result: IdResult): Group[] =>
  result.status === "found"
    ? [{ id: result.listed.kind, kind: result.listed.kind, things: [result.listed] }]
    : [];

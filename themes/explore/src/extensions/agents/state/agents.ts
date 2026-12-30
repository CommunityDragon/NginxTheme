// The page's state as signals: which list or thing shows, the filters, and what the files have about it.
import { computed } from "@preact/signals";
import { createListState } from "../../../lib/list-state";
import { hasAgents, hasPictures } from "../../../lib/valorant";
import { createVersionChoice } from "../../../lib/version-choice";
import {
  addressOf,
  FILTERS,
  type Filters,
  isOverview,
  KINDS,
  type Kind,
  PARAMETERS,
  placeInAddress,
  TABS,
  type Tab,
  type ThingKind,
  tabOf,
} from "./address";
import type { Lists } from "./files";
import { createIdSearch, type IdResult } from "./id-search";
import { createLibrary } from "./library";
import { entriesOf, filesOf, filesOfPage, type Group, groupsOf } from "./lists";
import { hasKind } from "./versions";

export type AgentsState = ReturnType<typeof createAgents>;

/** everything of a version ("val/latest") */
export function createAgents(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const isThere = (kind: ThingKind) => hasKind(version, kind);
  const ids = createIdSearch(library, ended);

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf },
      parameters: PARAMETERS,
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

  // a list that only newer versions have: the one it is under has the others
  const { kind: asked, key } = list.picks.peek();
  if (key === "" && !isOverview(asked) && !isThere(asked)) {
    list.picks.value = { kind: tabOf(asked), key };
  }

  /** a list that shows, of which the version has nothing */
  const isMissing = computed(() => {
    const { kind, key: thing } = list.picks.value;
    if (thing || isOverview(kind)) {
      return false;
    }
    return !library.has(kind) || (list.isListed.value && library.lists[kind].value.length === 0);
  });

  return {
    ...library,
    ...list,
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
    listsOf: (tab: Tab): ThingKind[] =>
      tab === "skins" ? [tab, ...TABS.skins] : TABS[tab].filter(isThere),
  };
}

/** the one thing that an id leads to */
const groupsWith = (result: IdResult): Group[] =>
  result.status === "found"
    ? [{ id: result.listed.kind, kind: result.listed.kind, things: [result.listed] }]
    : [];

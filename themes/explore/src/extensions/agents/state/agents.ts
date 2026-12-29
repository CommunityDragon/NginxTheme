// The page's state as signals: which list or thing shows, the filters, and what the files have about it.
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
import { createLibrary } from "./library";
import { entriesOf, filesOf, filesOfPage, type Group, groupsOf } from "./lists";
import { hasKind } from "./versions";

export type AgentsState = ReturnType<typeof createAgents>;

/** everything of a version ("val/latest") */
export function createAgents(version: string, ended: AbortSignal) {
  const library = createLibrary(version, ended);
  const isThere = (kind: ThingKind) => hasKind(version, kind);

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf },
      parameters: PARAMETERS,
      filters: FILTERS,
      filesOf: (kind) => filesOf(kind).filter(isThere),
      filesOfPage: (kind) => filesOfPage(kind).filter(isThere),
      entriesOf: (kind) => entriesOf(library, kind),
      groupsOf,
    },
    ended,
  );

  // a list that only newer versions have: the one it is under has the others
  const { kind: asked, key } = list.picks.peek();
  if (key === "" && !isOverview(asked) && !isThere(asked)) {
    list.picks.value = { kind: tabOf(asked), key };
  }

  return {
    ...library,
    ...list,
    ...createVersionChoice(version, hasAgents, list.writeAddress, ended),
    /** older versions have only names and texts */
    hasPictures: hasPictures(version),
    hasKind: isThere,
    /** the lists under a name on top that the version has; that of the skins is one of three */
    listsOf: (tab: Tab): ThingKind[] =>
      tab === "skins" ? [tab, ...TABS.skins] : TABS[tab].filter(isThere),
  };
}

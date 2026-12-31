// The page's state as signals: which list, picture or screen shows, the filters, and what the files have about it.
import { computed, effect, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict.ts";
import { inIdleTime } from "../../../lib/idle.ts";
import { hasInterface, interfaceFolder } from "../../../lib/interface-url.ts";
import { createListState } from "../../../lib/list-state.ts";
import { createVersionChoice } from "../../../lib/version-choice.ts";
import { TEST_SERVER } from "../../../lib/versions.ts";
import {
  addressOf,
  FILTERS,
  type Filters,
  KINDS,
  type Kind,
  PARAMETERS,
  placeInAddress,
} from "./address.ts";
import type { Lists } from "./files.ts";
import { createLibrary } from "./library.ts";
import { entriesOf, type Group, groupsOf } from "./lists.ts";
import { createWords } from "./words.ts";

export type InterfaceState = ReturnType<typeof createInterface>;

/** the other list says more about a picture or a screen */
const OTHER: Record<Kind, Kind> = { pictures: "screens", screens: "pictures" };

/** everything of a version ("lol/latest") */
export function createInterface(version: string, t: Translate, ended: AbortSignal) {
  const [game] = version.split("/");
  const folder = interfaceFolder(version);
  const library = createLibrary(folder, ended);

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf },
      parameters: PARAMETERS,
      filters: FILTERS,
      filesOf: (kind) => (folder ? [kind] : []),
      filesOfPage: (kind) => (folder ? [OTHER[kind]] : []),
      entriesOf: (kind) => entriesOf(kind, library.lists[kind].value),
      groupsOf: (entries, place) => groupsOf(entries, { ...place, game }),
    },
    ended,
  );

  // the filter for the screens has their names from the other list, which can come after everything that is seen
  effect(() => {
    const { kind, key } = list.picks.value;
    if (kind === "pictures" && key === "" && list.isListed.value) {
      inIdleTime(() => library.want("screens").catch(() => undefined));
    }
  });

  const choice = createVersionChoice(version, () => true, list.writeAddress, ended);
  const isThere = (name: string) =>
    hasInterface(`${game}/${name}`) ||
    // the newest number is the same as latest
    (game === "tft" && name !== TEST_SERVER && name === newest.value);
  const newest = computed(() => choice.versions.value.find((name) => name !== TEST_SERVER) ?? "");

  return {
    ...library,
    ...list,
    ...choice,
    versions: computed(() => choice.versions.value.filter(isThere)),
    version,
    game,
    t,
    ended,
    words: createWords(folder, ended),
    /** the parts of a screen are folded up on a phone, and stay as they were from one screen to the next */
    isListOpen: signal(false),
  };
}

// The page's state as signals: which list or thing shows, the filters, and what the files have about it.
import { batch, effect, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { createListState } from "../../../lib/list-state";
import { hasSkins } from "../../../lib/skins";
import { createVersionChoice } from "../../../lib/version-choice";
import {
  addressOf,
  FILTERS,
  type Filters,
  KINDS,
  type Kind,
  PARAMETERS,
  placeInAddress,
} from "./address";
import { createComingPatch } from "./coming-patch";
import type { Lists } from "./files";
import { createLibrary, skinWith } from "./library";
import { entriesOf, filesOf, type Group, groupsOf } from "./lists";
import { hasKind } from "./patches";
import { createSkinAssets } from "./skin-assets";

export type SkinsState = ReturnType<typeof createSkins>;

/** everything of a patch ("lol/latest") */
export function createSkins(version: string, t: Translate, ended: AbortSignal) {
  const library = createLibrary(version, t, ended);
  const isThere = (kind: Kind) => hasKind(version, kind);

  const list = createListState<Lists, Kind, Filters, Group>(
    {
      library,
      address: { kinds: KINDS, read: placeInAddress, write: addressOf },
      parameters: PARAMETERS,
      search: { version, locale: library.locale, folder: "collectibles" },
      filters: FILTERS,
      filesOf: (kind) => filesOf(kind).filter(isThere),
      filesOfPage: () => [],
      entriesOf: (kind) => entriesOf(library, kind),
      groupsOf: (entries, place) => groupsOf(library, entries, place),
    },
    ended,
  );

  // a list that only newer patches have: all of them have skins
  const { kind: asked, key } = list.picks.peek();
  if (key === "" && !isThere(asked)) {
    list.picks.value = { kind: "skins", key };
  }

  // a chroma and a form have numbers like skins, and are on the page of theirs
  effect(() => {
    const { kind, key: id } = list.picks.value;
    const isUnknown = kind === "skins" && id !== "" && !list.shown.value;
    const skin = isUnknown ? skinWith(library, id) : undefined;
    if (skin) {
      const isChroma = skin.chromas.some((chroma) => chroma.id === id);
      batch(() => {
        list.picks.value = { kind, key: skin.id };
        list.part.value = partOf(isChroma ? "chroma" : "form", id);
      });
      list.writeAddress();
    }
  });

  /** the video that was started, by its address */
  const playing = signal("");
  effect(() => {
    list.picks.value;
    playing.value = "";
  });

  return {
    ...library,
    ...list,
    ...createVersionChoice(version, hasSkins, list.writeAddress, ended),
    /** the lists that the patch has */
    kinds: KINDS.filter(isThere),
    comingPatch: createComingPatch(window.CD, version, ended),
    playing,
    assetsOf: createSkinAssets(version, list.shown, ended),
  };
}

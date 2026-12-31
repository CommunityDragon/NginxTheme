// The things of a kind as rows of a list: a picture, a name, and what a filter looks in.
import { folded } from "../../../lib/fold";
import { unitIcon } from "../../../lib/league-units";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { hasSearchWord } from "../../../lib/search-words.ts";
import { smallPicture } from "../../../lib/small-picture";
import { PARAMETERS } from "./address";
import type { ListedAugment, ListedItem, Rune } from "./files";
import { textLang } from "./files";
import { isCurrent } from "./groups";
import { isIn } from "./modes";
import type { NumbersState } from "./numbers";

/** one row */
export interface Row {
  key: string;
  name: string;
  /** a small picture */
  icon: string;
  /** the name and more, folded (lib/fold) */
  words: string;
  search?: string[];
}

const PICTURE = 80;

/** the address of a thing's small picture; its file is below the patch's folder */
export const pictureOf = (patch: string, icon = "") =>
  icon && smallPicture(`/${patch}/${icon}`, PICTURE);

const byName = (a: Row, b: Row) => a.name.localeCompare(b.name, window.CD.lang);

const rowOf = (
  patch: string,
  { id, name, icon, summary = "" }: ListedItem | Rune | ListedAugment,
): Row => ({
  key: String(id),
  name,
  icon: pictureOf(patch, icon),
  words: folded(`${name} ${summary} ${id}`),
});

/** what the mode has of the picked kind */
export function listed(state: NumbersState) {
  const mode = state.listMode.value;
  // a few that are not finished have no name
  const isOffered = (thing: ListedItem | ListedAugment) => thing.name !== "" && isIn(thing, mode);
  return {
    items: state.items.value.filter(isOffered),
    runes: state.runes.value.filter(isCurrent),
    augments: state.augments.value.filter(isOffered),
  };
}

/** what is typed in the filter, as the names are compared */
export const wordOf = (state: NumbersState) => folded(state.filter.value.trim());

/** a name of the list that is nearly what was typed, "" for none */
export const nearestIn = (state: NumbersState) =>
  nearestName(
    state.filter.value,
    rowsOf(state).rows.map(({ name }) => spelled(name)),
  );

export function matchesWord(state: NumbersState, key: string | number, word: string) {
  const kind = PARAMETERS[state.picks.value.kind];
  return hasSearchWord(state.searchWords(kind, key), word);
}

/** the rows of the kind that shows, by name, and the language of the names */
export function rowsOf(state: NumbersState): { rows: Row[]; lang?: string } {
  const { kind } = state.picks.value;
  if (kind === "champions") {
    const { champions, lang } = state.champions.value;
    return { rows: champions, lang };
  }
  if (kind === "units") {
    const rows = state.units.listed.value.map((unit) => ({
      key: unit.id,
      name: unit.name,
      icon: pictureOf(state.patch, unitIcon(unit)),
      words: folded([unit.name, unit.englishName, unit.id, unit.key].join(" ")),
      search: unit.search,
    }));
    return { rows, lang: textLang };
  }
  const rows = listed(state)[kind].map((thing) => rowOf(state.patch, thing));
  return { rows: rows.sort(byName), lang: textLang };
}

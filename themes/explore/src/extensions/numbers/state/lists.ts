// The things of a kind as rows of a list: a picture, a name, and what a filter looks in.
import { folded } from "../../../lib/fold";
import { unitIcon } from "../../../lib/league-units";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { hasSearchWord } from "../../../lib/search-words.ts";
import { smallPicture } from "../../../lib/small-picture";
import { type Kind, PARAMETERS } from "./address";
import type { ListedAugment, ListedItem, Rune } from "./files";
import { textLang } from "./files";
import { isCurrent } from "./groups";
import { isIn } from "./modes";
import type { PickedState } from "./picked";
import { matchesUnit } from "./units";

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

/** what the mode of the list has */
export function listed(state: PickedState) {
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
export const wordOf = (state: PickedState) => folded(state.text.value.trim());

/** the champions that the filters leave */
export function foundChampions(state: PickedState) {
  const word = wordOf(state);
  const { only, lane } = state.chips.value;
  const stats = state.championStats.value;
  return state.champions.value.champions.filter(
    ({ key, words, roles }) =>
      (words.includes(word) || matchesWord(state, key, word)) &&
      (only === "" || roles.includes(only)) &&
      (lane === "" || stats.get(key)?.positions?.some(({ position }) => position === lane)),
  );
}

/** the stats of an item that a chip stands for: percent and flat move speed are one */
const hasStat = (item: ListedItem, stat: string) =>
  item.stats[stat] !== undefined || item.stats[`${stat}Percent`] !== undefined;

/** whether what is typed in the filter is in a thing's name, its few words or its id */
export function isFound(
  state: PickedState,
  { name, summary = "", id }: ListedItem | Rune | ListedAugment,
) {
  const word = wordOf(state);
  return folded(`${name} ${summary} ${id}`).includes(word) || matchesWord(state, id, word);
}

/** the items of the shop that the filters leave */
export function foundItems(state: PickedState) {
  const { only } = state.chips.value;
  return listed(state).items.filter(
    (item) => isFound(state, item) && (only === "" || hasStat(item, only)),
  );
}

/** the units that the filters leave */
export function foundUnits(state: PickedState) {
  const word = wordOf(state);
  return state.units.listed.value.filter((unit) => matchesUnit(unit, word));
}

/** a name of the list that is nearly what was typed, "" for none */
export const nearestIn = (state: PickedState) =>
  nearestName(
    state.text.value,
    rowsOf(state, state.list.value.kind).rows.map(({ name }) => spelled(name)),
  );

export function matchesWord(state: PickedState, key: string | number, word: string) {
  const kind = PARAMETERS[state.list.value.kind];
  return hasSearchWord(state.searchWords(kind, key), word);
}

/** everything of a kind by name, and the language of the names */
export function rowsOf(state: PickedState, kind: Kind): { rows: Row[]; lang?: string } {
  if (kind === "champions") {
    const { champions, lang } = state.champions.value;
    return { rows: champions, lang };
  }
  if (kind === "units") {
    const rows = state.units.all.value.map((unit) => ({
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

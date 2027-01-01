// What narrows a list down: the regions as signs, what a card costs, a choice for everything else, and what
// is only on or off.
import type { FunctionComponent } from "preact";
import { type ListFilter, ListFilters } from "../../../components/ListFilters";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import { spelledOut } from "../../../lib/words";
import { FILTERS, type FilterName, tabOf } from "../state/address";
import type { CardsState } from "../state/cards";
import { collectionOf, YES } from "../state/collectibles";
import { thingOf } from "../state/library";
import { choicesOf, HIGH_COST } from "../state/lists";
import { kindText, rarityText, wordFor } from "../state/names";
import { starsOf } from "./things";

/** FilterBar's props */
export interface FilterBarProps {
  t: Translate;
  state: CardsState;
}

/** filters that only ask whether something is so */
const YES_NO: FilterName[] = ["store", "legacy"];

/** those of which several can be picked, each as short as a sign or a number */
const SIGNS: FilterName[] = ["region", "cost"];

const COSTS = Array.from({ length: HIGH_COST + 1 }, (_, cost) => String(cost));

/** the filters of the list that shows */
export const FilterBar: FunctionComponent<FilterBarProps> = ({ t, state }) => {
  const list = state.listed.value;
  return (
    <ListFilters
      state={state}
      find={t(`find_${tabOf(list)}`)}
      filters={FILTERS[list]
        .map((name) => filterOf(t, state, name))
        .filter(({ look, choices }) => look !== "chips" || choices.length > 0)}
    />
  );
};

if (import.meta.env.MODE === "development") {
  FilterBar.displayName = "FilterBar";
}

function filterOf(t: Translate, state: CardsState, name: FilterName): ListFilter {
  const filter = {
    id: name,
    label: t(name === "collection" ? "itsCollection" : name),
    picked: state.filters.value[name] ?? [],
    onPick: (ids: string[]) => state.pickFilter(name, ids),
  };
  if (YES_NO.includes(name)) {
    return { ...filter, look: "chips", choices: yesOf(t, state, name) };
  }
  if (SIGNS.includes(name)) {
    const choices = name === "cost" ? costsOf(t) : regionsIn(state);
    return { ...filter, look: "signs", choices };
  }

  const choices = choicesIn(t, state, name);
  // two keywords can have the same name, which the filter takes as one
  const [picked = ""] = filter.picked;
  const ofName = choices.find((choice) => choice.name === nameOf(t, state, name, picked));
  return { ...filter, choices, picked: picked ? [ofName?.id ?? picked] : [] };
}

const costsOf = (t: Translate) =>
  COSTS.map((id) => ({
    id,
    name: `${t("cost")} ${id}`,
    sign: Number(id) === HIGH_COST ? `${id}+` : id,
  }));

/** those that have something in this list */
function regionsIn(state: CardsState) {
  const ids = state.isListed.value ? choicesOf(state, state.listed.value, "region") : [];
  return ids.map((id) => {
    const region = thingOf(state, "regions", id);
    const picture = pictureOf(state.version, region?.icon ?? null, 80);
    return { id, name: region?.name || spelledOut(id), picture };
  });
}

/** nothing for what no thing of the version has */
function yesOf(t: Translate, state: CardsState, name: FilterName) {
  const isOn = state.filters.value[name] !== undefined;
  const isThere =
    !state.isListed.value || isOn || choicesOf(state, state.listed.value, name).length > 0;
  return isThere ? [{ id: YES, name: t(name) }] : [];
}

function choicesIn(t: Translate, state: CardsState, name: FilterName) {
  const ids = state.isListed.value ? choicesOf(state, state.listed.value, name) : [];
  const [picked = ""] = state.filters.value[name] ?? [];
  // the picked collection can be one of which this list has nothing
  const named = [...ids, ...(name === "collection" && picked ? [picked] : [])].map((id) => ({
    id,
    name: nameOf(t, state, name, id),
  }));
  const choices = named.filter(
    (choice, index) => named.findIndex((one) => one.name === choice.name) === index,
  );
  if (name === "keyword" || name === "collection") {
    choices.sort((a, b) => a.name.localeCompare(b.name, window.CD.lang));
  }
  return choices;
}

function nameOf(t: Translate, state: CardsState, name: FilterName, id: string) {
  switch (name) {
    case "set":
      return thingOf(state, "sets", id)?.name ?? spelledOut(id);
    case "keyword":
      return thingOf(state, "keywords", id)?.name || spelledOut(id);
    case "collection":
      return collectionOf(state, id) ?? id;
    case "source":
      return kindText(t, state, "source", id);
    case "stars":
      return starsOf(Number(id));
    case "type":
      return wordFor(state, "types", id);
    case "style":
      return wordFor(state, "playStyles", id);
    case "difficulty":
      return wordFor(state, "difficulties", id);
    default:
      return tabOf(state.listed.value) === "collection"
        ? rarityText(t, state, id)
        : wordFor(state, "rarities", id);
  }
}

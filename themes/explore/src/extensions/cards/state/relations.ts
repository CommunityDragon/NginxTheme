// Which things belong together: the cards a card comes from, the champions a power or an item belongs to,
// and the adventures and foes that have a power.
import { lookupKey } from "../../../lib/file-library.ts";
import { inOrder } from "../../../lib/words.ts";
import type { Adventure, Card, Encounter, ListedCard, ListedChampion } from "./files.ts";
import { type Library, pickedFrom, thingOf } from "./library.ts";

/** the cards on the page of a card, by the key of their heading */
export interface RelatedCards {
  /** a champion's other levels */
  levels: ListedCard[];
  makes: ListedCard[];
  madeBy: ListedCard[];
  versions: ListedCard[];
  championSpell: ListedCard[];
}

const isLevelOf = (card: ListedCard, other: ListedCard) =>
  card.isChampion && other.isChampion && other.name === card.name && other.type === card.type;

/** the cards that belong to one, each under a single heading */
export function relatedCards(library: Library, card: Card): RelatedCards {
  const shown = new Set([lookupKey(card.id)]);
  const take = (cards: ListedCard[]) =>
    cards.filter(({ id }) => {
      const isNew = !shown.has(lookupKey(id));
      shown.add(lookupKey(id));
      return isNew;
    });

  const linked = pickedFrom(library, "cards", card.associatedCards);
  const base = thingOf(library, "cards", card.baseCard);
  const others = [
    ...(base ? [base] : []),
    ...pickedFrom(library, "cards", [...card.alternateCards, ...(base?.alternateCards ?? [])]),
  ];
  const isLinkedTo = (other: ListedCard) =>
    other.associatedCards.some((id) => lookupKey(id) === lookupKey(card.id));

  return {
    levels: take(linked.filter((other) => isLevelOf(card, other))),
    championSpell: take(
      pickedFrom(library, "cards", card.championSpell ? [card.championSpell] : []),
    ),
    versions: take(others),
    makes: take(linked),
    madeBy: take(library.lists.cards.value.filter(isLinkedTo)),
  };
}

/** a champion that has a thing, and the star or level that gives it */
export interface Holder {
  champion: ListedChampion;
  star?: number | null;
  level?: number;
}

/** the champions whose stars or levels give a power or an item, and those the files name */
export function holdersOf(library: Library, id: string, named: string[] = []): Holder[] {
  const holders = new Map<ListedChampion, Holder>();
  const key = lookupKey(id);
  const gives = ({ powers, items }: { powers: string[]; items: { item: string }[] }) =>
    [...powers, ...items.map(({ item }) => item)].some((one) => lookupKey(one) === key);

  for (const champion of library.lists.champions.value) {
    const star = [...champion.constellation, ...champion.starPowers].find(gives);
    const level = star ? undefined : champion.levels.find(gives);
    if (star || level || named.includes(champion.id)) {
      holders.set(champion, { champion, star: star?.star, level: level?.level });
    }
  }
  return [...holders.values()];
}

/** the adventures that have a power from the start */
export const adventuresWith = (library: Library, power: string): Adventure[] =>
  library.lists.adventures.value.filter(({ powers }) => powers.includes(power));

/** the foes that have a power, each once: the files have a foe for every difficulty */
export function foesWith(library: Library, power: string): Encounter[] {
  const foes = library.lists.encounters.value.filter(({ battles }) =>
    battles.some(({ powers }) => powers.includes(power)),
  );
  return [...new Map(foes.map((foe) => [`${foe.name}/${foe.card}`, foe])).values()];
}

/** where encounters stand on the page of an adventure; a type that came later is after them */
const ENCOUNTER_TYPES = [
  "enemy",
  "strongEnemy",
  "miniboss",
  "boss",
  "supportChampion",
  "healer",
  "shop",
  "treasure",
  "reward",
  "special",
  "home",
];

/** the encounters of an adventure that the files name, those that differ only in their numbers as one */
export function encountersOf(library: Library, adventure: string) {
  const own = library.lists.encounters.value.filter(({ adventures }) =>
    adventures.includes(adventure),
  );
  const byFoe = new Map<string, Encounter[]>();
  for (const encounter of own) {
    const key = `${encounter.type}/${encounter.name}/${encounter.card}`;
    byFoe.set(key, [...(byFoe.get(key) ?? []), encounter]);
  }
  const types = own.flatMap(({ type }) => (type ? [type] : []));
  return inOrder(ENCOUNTER_TYPES, types).map((type) => ({
    type,
    foes: [...byFoe.values()].filter(([foe]) => foe.type === type),
  }));
}

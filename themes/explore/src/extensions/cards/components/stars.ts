// What a star, a star power or a level gives: its powers, items and relics, as links and pictures.
import type { Kind } from "../state/address";
import type { CardsState } from "../state/cards";
import type { GivenItem, Item, Power, Relic } from "../state/files";
import { thingOf } from "../state/library";

/** one thing that is given */
export interface Gift {
  kind: Kind;
  thing: Power | Item | Relic;
}

/** an item's id can be a relic's */
function itemOf(state: CardsState, { item }: GivenItem): Gift[] {
  const known = thingOf(state, "items", item);
  const relic = known ? undefined : thingOf(state, "relics", item);
  return [
    ...(known ? [{ kind: "items", thing: known } as const] : []),
    ...(relic ? [{ kind: "relics", thing: relic } as const] : []),
  ];
}

/** everything that is given, each thing once */
export function giftsOf(state: CardsState, given: { powers: string[]; items: GivenItem[] }) {
  const powers = given.powers.flatMap((id): Gift[] => {
    const thing = thingOf(state, "powers", id);
    return thing ? [{ kind: "powers", thing }] : [];
  });
  const gifts = [...powers, ...given.items.flatMap((item) => itemOf(state, item))];
  return [...new Map(gifts.map((gift) => [gift.thing.id, gift])).values()];
}

/** the picture of the first thing that a star gives */
export const starIcon = (state: CardsState, given: { powers: string[]; items: GivenItem[] }) =>
  giftsOf(state, given).find(({ thing }) => thing.icon)?.thing.icon ?? null;

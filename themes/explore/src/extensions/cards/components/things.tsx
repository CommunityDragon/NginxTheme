// What the tile of a card, a champion, an adventure and a foe shows.
import type { ComponentChildren } from "preact";
import type { ArtThing } from "../../../components/ArtTile";
import type { TextThing } from "../../../components/TextRow";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { pictureOf } from "../../../lib/version-pictures";
import type { CardsState } from "../state/cards";
import type {
  Adventure,
  Encounter,
  Item,
  ListedCard,
  ListedChampion,
  Power,
  Relic,
} from "../state/files";
import { thingOf } from "../state/library";
import { kindText, langOf, rarityText, regionNames, wordFor } from "../state/names";
import { hasRoundPicture, isRoundIcon } from "../state/pictures";

/** the signs of the regions; their names are read out */
export const regionSigns = (state: CardsState, ids: string[]) =>
  ids.map((id) => {
    const region = thingOf(state, "regions", id);
    const source = pictureOf(state.version, region?.icon ?? null, 80);
    return (
      source && <img key={id} src={source} alt={region?.name} title={region?.name} class="sign" />
    );
  });

/** the name and the picture of a tile */
const titled = (state: CardsState, name: string, picture: string | null) => ({
  name,
  lang: langOf(state, name),
  source: pictureOf(state.version, picture, 320),
});

/** the art of what is played from the hand is a circle */
const lookOf = (card: ListedCard) => (hasRoundPicture(card) ? "is-round" : undefined);

/** a card with its cost, its regions, and its attack and health or its type */
export const cardTile = (
  state: CardsState,
  card: ListedCard,
  about?: ComponentChildren,
): ArtThing => ({
  ...titled(state, card.name || card.id, card.picture),
  look: lookOf(card),
  badge: card.cost,
  about: about ?? (
    <>
      {regionSigns(state, card.regions)}
      {card.type === "unit" ? (
        <span class="num">{`${card.attack} | ${card.health}`}</span>
      ) : (
        card.type && wordFor(state, "types", card.type)
      )}
    </>
  ),
});

/** a champion of The Path of Champions with its regions and title */
export const championTile = (
  state: CardsState,
  champion: ListedChampion,
  about?: ComponentChildren,
): ArtThing => ({
  ...titled(state, champion.name, champion.picture),
  about: about ?? (
    <>
      {regionSigns(state, champion.regions)}
      <span class="art-tile__caps">{champion.title}</span>
    </>
  ),
});

/** 2.5 stars are "2.5 ★" */
export const starsOf = (stars: number) => `${stars.toLocaleString(window.CD.lang)} ★`;

/** an adventure with its region and how hard it is */
export const adventureTile = (state: CardsState, adventure: Adventure): ArtThing => ({
  ...titled(state, adventure.name, adventure.picture),
  about: (
    <>
      {adventure.region && regionSigns(state, [adventure.region])}
      {adventure.stars !== null && <span class="num">{starsOf(adventure.stars)}</span>}
    </>
  ),
});

/** a foe with the picture of its card */
export function foeTile(state: CardsState, t: Translate, foe: Encounter): ArtThing {
  const card = thingOf(state, "cards", foe.card);
  return {
    ...titled(state, foe.name, card?.picture ?? null),
    look: card && lookOf(card),
    about: foe.type && kindText(t, state, "encounter", foe.type),
  };
}

/** a relic, a power or an item with its text */
export function giftRow(state: CardsState, t: Translate, gift: Relic | Power | Item): TextThing {
  const { id, name, icon, rarity, description } = gift;
  return {
    name: name || id,
    lang: langOf(state, name),
    textLang: langOf(state, description),
    source: pictureOf(state.version, icon, 80),
    look: isRoundIcon(icon) ? "is-round" : undefined,
    about: rarity ? rarityText(t, state, rarity) : undefined,
    text: description,
  };
}

/** the names of the regions, for a line of text */
export const regionLine = (state: CardsState, ids: string[]) => nameList(regionNames(state, ids));

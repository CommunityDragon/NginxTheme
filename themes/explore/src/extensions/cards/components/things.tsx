// What the tile of a card, a champion, an adventure and a foe shows.
import type { ComponentChildren } from "preact";
import type { Translate } from "../../../lib/dict";
import type { CardsState } from "../state/cards";
import type { Adventure, Card, Champion, Encounter } from "../state/files";
import { thingOf } from "../state/library";
import { regionNames, wordFor } from "../state/names";
import { hasRoundPicture, pictureOf } from "../state/pictures";
import type { ArtThing } from "./ArtTile";

/** the signs of the regions; their names are read out */
export const regionSigns = (state: CardsState, ids: string[]) =>
  ids.map((id) => {
    const region = thingOf(state, "regions", id);
    const source = pictureOf(state.version, region?.icon ?? null, 80);
    return (
      source && <img key={id} src={source} alt={region?.name} title={region?.name} class="sign" />
    );
  });

/** a card with its cost, its regions, and its attack and health or its type */
export const cardTile = (state: CardsState, card: Card, about?: ComponentChildren): ArtThing => ({
  name: card.name || card.id,
  picture: card.picture,
  isRound: hasRoundPicture(card),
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
  champion: Champion,
  about?: ComponentChildren,
): ArtThing => ({
  name: champion.name,
  picture: champion.picture,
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
  name: adventure.name,
  picture: adventure.picture,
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
    name: foe.name,
    picture: card?.picture ?? null,
    isRound: card && hasRoundPicture(card),
    about: foe.type && t(`encounter_${foe.type}`),
  };
}

/** the names of the regions, for a line of text */
export const regionLine = (state: CardsState, ids: string[]) => regionNames(state, ids).join(", ");

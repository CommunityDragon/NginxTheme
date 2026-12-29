// A relic, a power or an item with its text, to read without opening it.
import type { FunctionComponent } from "preact";
import type { CardsState } from "../state/cards";
import type { Item, Power, Relic } from "../state/files";
import { langOf, wordFor } from "../state/names";
import { isRoundIcon, pictureOf } from "../state/pictures";

/** GiftRow's props */
export interface GiftRowProps {
  state: CardsState;
  /** none while the list is on its way */
  gift?: Relic | Power | Item;
}

/** as high as three lines of text under a name */
export const GIFT_HEIGHT = 96;
export const GIFT_WIDTH = 300;

/** inside a link with the class "gift-row" */
export const GiftRow: FunctionComponent<GiftRowProps> = ({ state, gift }) => {
  if (!gift) {
    return <span class="gift-row__icon" />;
  }
  const { id, name, icon, rarity, description } = gift;
  const source = pictureOf(state.version, icon, 80);
  return (
    <>
      <span class={isRoundIcon(icon) ? "gift-row__icon is-round" : "gift-row__icon"}>
        {source && <img src={source} alt="" loading="lazy" decoding="async" />}
      </span>
      <span class="gift-row__text">
        <span class="gift-row__name">
          <b lang={langOf(state, name)}>{name || id}</b>
          {rarity && <span>{wordFor(state, "rarities", rarity)}</span>}
        </span>
        <span class="gift-row__about" lang={langOf(state, description)}>
          {description}
        </span>
      </span>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  GiftRow.displayName = "GiftRow";
}

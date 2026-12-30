// Some relics, powers or items under a heading, with their texts.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import { TextRow } from "../../../components/TextRow";
import type { Translate } from "../../../lib/dict";
import type { CardsState } from "../state/cards";
import type { Item, Power, Relic } from "../state/files";
import { giftRow } from "./things";

/** GiftRows' props */
export interface GiftRowsProps {
  t: Translate;
  state: CardsState;
  title: string;
  kind: "relics" | "powers" | "items";
  gifts: (Relic | Power | Item)[];
}

/** nothing when there are none */
export const GiftRows: FunctionComponent<GiftRowsProps> = ({ t, state, title, kind, gifts }) => {
  if (gifts.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {title}
        <span class="num">{gifts.length}</span>
      </h3>
      <div class="text-rows">
        {gifts.map((gift) => (
          <PageLink key={gift.id} state={state} to={{ kind, key: gift.id }} class="text-row">
            <TextRow thing={giftRow(state, t, gift)} />
          </PageLink>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  GiftRows.displayName = "GiftRows";
}

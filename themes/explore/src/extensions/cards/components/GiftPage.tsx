// A relic, a power or an item: what it does, whose it is, and where it comes from.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { CardsState } from "../state/cards";
import type { Item, Power, Relic } from "../state/files";
import { pickedFrom } from "../state/library";
import { kindText, rarityText } from "../state/names";
import { adventuresWith, foesWith, type Holder, holdersOf } from "../state/relations";
import { CardText } from "./CardText";
import { PageHeader } from "./PageHeader";
import { type LinkedTile, Tiles } from "./Tiles";
import { adventureTile, cardTile, championTile, foeTile } from "./things";

/** GiftPage's props */
export interface GiftPageProps {
  t: Translate;
  state: CardsState;
  gift: Relic | Power | Item;
}

/** what the game's files do not say is left out */
export const GiftPage: FunctionComponent<GiftPageProps> = ({ t, state, gift }) => {
  const { id, rarity, description, associatedCards } = gift;
  const isPower = state.picks.value.kind === "powers";
  const holders = holdersOf(state, id, "champions" in gift ? gift.champions : []);
  const facts = [
    rarity && rarityText(t, state, rarity),
    "kind" in gift && gift.kind && kindText(t, state, "source", gift.kind),
    "isPermanent" in gift && gift.isPermanent && t("permanent"),
  ];
  return (
    <>
      <PageHeader t={t} state={state} subtitle={facts.filter(Boolean).join(" · ")} />
      <section class="numbers-card">
        {description ? (
          <CardText t={t} state={state} text={gift} />
        ) : (
          <p class="numbers-none">{t("noText")}</p>
        )}
        {"asYours" in gift && gift.asYours && (
          <div class="level-up">
            <h3>{t("asYours")}</h3>
            <CardText t={t} state={state} text={gift.asYours} />
          </div>
        )}
      </section>
      <Tiles
        state={state}
        title={t("champions")}
        tiles={holders.map((holder) => ({
          key: holder.champion.id,
          to: { kind: "champions", key: holder.champion.id },
          thing: championTile(state, holder.champion, placeOf(holder)),
        }))}
      />
      <Tiles
        state={state}
        title={t("cards")}
        tiles={pickedFrom(state, "cards", associatedCards).map((card) => ({
          key: card.id,
          to: { kind: "cards", key: card.id },
          thing: cardTile(state, card),
        }))}
      />
      {isPower && <Tiles state={state} title={t("adventures")} tiles={adventures()} />}
      {isPower && <Tiles state={state} title={t("foes")} tiles={foes()} />}
    </>
  );

  /** "Star 4" or "Level 12"; the champion's regions when the files only name it */
  function placeOf({ star, level }: Holder) {
    if (star) {
      return t("starN", { n: star });
    }
    return level ? t("levelN", { n: level }) : undefined;
  }

  function adventures(): LinkedTile[] {
    return adventuresWith(state, id).map((adventure) => ({
      key: adventure.id,
      to: { kind: "adventures", key: adventure.id },
      thing: adventureTile(state, adventure),
    }));
  }

  function foes(): LinkedTile[] {
    return foesWith(state, id).map((foe) => ({
      key: foe.id,
      to: foe.card ? { kind: "cards", key: foe.card } : undefined,
      thing: foeTile(state, t, foe),
    }));
  }
};

if (import.meta.env.MODE === "development") {
  GiftPage.displayName = "GiftPage";
}

// A card: its picture in full, what it does with its words explained, how a champion levels up, and the
// cards that belong to it.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { PageLink } from "../../../components/PageLink";
import { StatGrid } from "../../../components/StatGrid";
import type { Stat } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { fullPicture, pictureOf } from "../../../lib/version-pictures";
import type { CardsState } from "../state/cards";
import type { Card, ListedCard } from "../state/files";
import { pickedFrom, thingOf } from "../state/library";
import { langOf, rarityText, wordFor } from "../state/names";
import { hasRoundPicture } from "../state/pictures";
import { relatedCards } from "../state/relations";
import { CardText, WordButton } from "./CardText";
import { PageHeader } from "./PageHeader";
import { Tiles } from "./Tiles";
import { cardTile, regionLine } from "./things";

/** CardPage's props */
export interface CardPageProps {
  t: Translate;
  state: CardsState;
  /** as the list has it */
  card: ListedCard;
  /** everything about it, when it is there */
  whole?: Card;
}

/** the picture and what it does stand at once. A champion's card leads to its page in The Path of Champions too */
export const CardPage: FunctionComponent<CardPageProps> = ({ t, state, card, whole }) => {
  const { type, regions, picture, description } = card;
  const champion = state.lists.champions.value.find((one) => one.card === card.id);
  const facts = [regionLine(state, regions), type && wordFor(state, "types", type)];

  return (
    <>
      <PageHeader t={t} state={state} subtitle={facts.filter(Boolean).join(" · ")}>
        {champion && (
          <PageLink state={state} to={{ kind: "champions", key: champion.id }} class="chip">
            {t("path")}
          </PageLink>
        )}
      </PageHeader>

      <ArtPage
        picture={fullPicture(state.version, picture)}
        look={hasRoundPicture(card) ? "is-round" : undefined}
        label={t("fullPicture")}
      >
        <StatGrid stats={numbersOf(card, t)} />
        <Keywords state={state} card={card} />
        {description && (
          <CardText t={t} state={state} text={whole ?? { description, markup: description }} />
        )}
        {whole && <LevelUp t={t} state={state} card={whole} />}
      </ArtPage>
      {whole ? <Rest t={t} state={state} card={whole} /> : <div class="page-rest" aria-busy />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  CardPage.displayName = "CardPage";
}

interface CardPartProps {
  t: Translate;
  state: CardsState;
  card: Card;
}

function LevelUp({ t, state, card: { levelUp, flavor } }: CardPartProps) {
  return (
    <>
      {levelUp && (
        <div class="level-up">
          <h3>{t("levelUp")}</h3>
          <CardText t={t} state={state} text={levelUp} />
        </div>
      )}
      {flavor && (
        <p class="flavor" lang={langOf(state, flavor)}>
          {flavor}
        </p>
      )}
    </>
  );
}

function Rest({ t, state, card }: CardPartProps) {
  const related = Object.entries(relatedCards(state, card));
  return (
    <>
      <section class="numbers-card card-facts">
        <StatGrid stats={factsOf(card, state, t)} />
      </section>
      {related.map(([id, cards]) => (
        <Tiles
          key={id}
          state={state}
          title={t(`related_${id}`)}
          tiles={cards.map((other: ListedCard) => ({
            key: other.id,
            to: { kind: "cards", key: other.id },
            thing: cardTile(state, other),
          }))}
        />
      ))}
    </>
  );
}

/** what it costs, and what it fights with */
function numbersOf({ type, cost, attack, health }: ListedCard, t: Translate): Stat[] {
  const fights = type === "unit" || type === "equipment" || attack > 0 || health > 0;
  return [
    { id: "cost", name: t("cost"), value: String(cost) },
    ...(fights ? [{ id: "attack", name: t("attack"), value: String(attack) }] : []),
    ...(fights ? [{ id: "health", name: t("health"), value: String(health) }] : []),
  ];
}

/** where it is from and where it can be played; only what the card has */
function factsOf(card: Card, state: CardsState, t: Translate): Stat[] {
  const { set, rarity, subtypes, formats, isCollectible, artist } = card;
  const named = (kind: "subtypes" | "formats", ids: string[]) =>
    nameList(ids.map((id) => wordFor(state, kind, id)));
  const facts = {
    set: thingOf(state, "sets", set)?.name,
    rarity: rarity && rarityText(t, state, rarity),
    fact_subtypes: named("subtypes", subtypes),
    fact_formats: named("formats", formats),
    fact_collectible: t(isCollectible ? "yes" : "no"),
    fact_artist: artist,
    fact_code: card.id,
  };
  return Object.entries(facts).flatMap(([id, value]) =>
    value ? [{ id, name: t(id), value }] : [],
  );
}

/** a press on one opens its meaning */
function Keywords({ state, card }: Pick<CardPageProps, "state" | "card">) {
  const keywords = pickedFrom(state, "keywords", card.keywords).filter(({ name }) => name);
  if (keywords.length === 0) {
    return null;
  }
  return (
    <div class="keyword-row">
      {keywords.map(({ id, name, icon }) => {
        const source = pictureOf(state.version, icon, 80);
        return (
          <WordButton key={id} state={state} id={id} class="chip">
            {source && <img src={source} alt="" width={20} height={20} />}
            <span lang={langOf(state, name)}>{name}</span>
          </WordButton>
        );
      })}
    </div>
  );
}

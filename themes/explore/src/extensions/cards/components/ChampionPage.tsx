// A champion of The Path of Champions: the constellation, the deck it starts with, the relics made for it
// and its levels.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import type { CardsState } from "../state/cards";
import type { Champion, ListedChampion } from "../state/files";
import { thingOf } from "../state/library";
import { langOf, wordFor } from "../state/names";
import { CardText } from "./CardText";
import { GiftRows } from "./GiftRows";
import { LevelTable } from "./LevelTable";
import { PageHeader } from "./PageHeader";
import { Gifts, StarList } from "./StarList";
import { StarMap } from "./StarMap";
import { Tiles } from "./Tiles";
import { cardTile, regionLine } from "./things";

/** ChampionPage's props */
export interface ChampionPageProps {
  t: Translate;
  state: CardsState;
  /** as the list has it */
  champion: ListedChampion;
  /** everything about it, when it is there */
  whole?: Champion;
}

/** its name stands at once, and what is below it comes in one piece */
export const ChampionPage: FunctionComponent<ChampionPageProps> = (props) => {
  const { t, state, champion, whole } = props;
  const { regions, card, playStyle, difficulty } = champion;
  const facts = [
    regionLine(state, regions),
    difficulty && wordFor(state, "difficulties", String(difficulty)),
    playStyle && wordFor(state, "playStyles", playStyle),
  ];

  return (
    <>
      <PageHeader t={t} state={state} subtitle={facts.filter(Boolean).join(" · ")}>
        {thingOf(state, "cards", card) && (
          <PageLink state={state} to={{ kind: "cards", key: card }} class="chip">
            {t("itsCard")}
          </PageLink>
        )}
      </PageHeader>
      {whole ? <Rest t={t} state={state} champion={whole} /> : <div class="page-rest" aria-busy />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionPage.displayName = "ChampionPage";
}

interface ChampionPartProps {
  t: Translate;
  state: CardsState;
  champion: Champion;
}

/** older versions have three star powers in a row in place of the constellation */
function Rest({ t, state, champion }: ChampionPartProps) {
  const { id, constellation, deck, levels, lore } = champion;
  const own = state.lists.relics.value.filter(({ champions }) => champions.includes(id));
  const cards = deck.flatMap(({ card: key, count }) => {
    const known = thingOf(state, "cards", key);
    return known ? [{ known, count }] : [];
  });

  return (
    <>
      {constellation.length > 0 ? (
        <>
          <StarMap state={state} champion={champion} onPick={state.pickStar} />
          <StarList t={t} state={state} champion={champion} onPick={state.pickStar} />
        </>
      ) : (
        <StarPowers t={t} state={state} champion={champion} />
      )}
      <Tiles
        state={state}
        title={t("startingDeck")}
        tiles={cards.map(({ known, count }) => ({
          key: known.id,
          to: { kind: "cards", key: known.id },
          thing: { ...cardTile(state, known), count },
        }))}
      />
      <GiftRows t={t} state={state} title={t("ownRelics")} kind="relics" gifts={own} />
      {lore && (
        <section class="numbers-group">
          <h3 lang={langOf(state, champion.title)}>{champion.title}</h3>
          <p class="numbers-card about-text" lang={langOf(state, lore)}>
            {lore}
          </p>
        </section>
      )}
      <LevelTable t={t} state={state} levels={levels} />
    </>
  );
}

/** the first versions say none */
function StarPowers({ t, state, champion }: ChampionPartProps) {
  if (champion.starPowers.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {t("starPowers")}
        <span class="num">{champion.starPowers.length}</span>
      </h3>
      <ol class="star-list">
        {champion.starPowers.map((power) => (
          <li key={power.star} class="numbers-card star-item">
            <span class="star-picture">
              <span class="star-picture__only num">{`${power.star} ★`}</span>
            </span>
            <div>
              <h4 lang={langOf(state, power.name)}>{power.name}</h4>
              <CardText t={t} state={state} text={power} />
              <Gifts state={state} given={power} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

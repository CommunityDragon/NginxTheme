// An adventure: how hard it is, who can go on it, the powers of its foes, and whom one meets as far as the
// game's files say.
import type { FunctionComponent } from "preact";
import { ArtPage } from "../../../components/ArtPage";
import { PageLink } from "../../../components/PageLink";
import { StatGrid } from "../../../components/StatGrid";
import type { Stat } from "../../../lib/amounts";
import type { Translate } from "../../../lib/dict";
import { fullPicture, pictureOf } from "../../../lib/version-pictures";
import { ownText } from "../../../lib/words";
import type { CardsState } from "../state/cards";
import type { Adventure, Encounter } from "../state/files";
import { pickedFrom, thingOf } from "../state/library";
import { kindText, langOf } from "../state/names";
import { hasRoundPicture } from "../state/pictures";
import { encountersOf } from "../state/relations";
import { GiftRows } from "./GiftRows";
import { PageHeader } from "./PageHeader";
import { Gifts } from "./StarList";
import { Tiles } from "./Tiles";
import { cardTile, championTile, regionLine, starsOf } from "./things";

/** AdventurePage's props */
export interface AdventurePageProps {
  t: Translate;
  state: CardsState;
  adventure: Adventure;
}

/** most are open to every champion, and say nothing about it */
export const AdventurePage: FunctionComponent<AdventurePageProps> = (props) => {
  const { t, state, adventure } = props;
  const { id, kind, region, picture, description, champions, boss, powers } = adventure;
  const card = thingOf(state, "cards", boss);
  const encounters = encountersOf(state, id);
  const isPlain = kind === "adventure";
  const facts = [
    region && regionLine(state, [region]),
    !isPlain && (ownText(t, kind) ?? kindText(t, state, "adventure", kind)),
  ];

  return (
    <>
      <PageHeader t={t} state={state} subtitle={facts.filter(Boolean).join(" · ")} />
      <ArtPage
        picture={fullPicture(state.version, picture)}
        shape="is-short"
        label={t("fullPicture")}
      >
        <StatGrid stats={factsOf(props)} />
        {description && (
          <p class="about-text" lang={langOf(state, description)}>
            {description}
          </p>
        )}
      </ArtPage>

      <Tiles
        state={state}
        title={t("onlyFor")}
        tiles={pickedFrom(state, "champions", champions).map((champion) => ({
          key: champion.id,
          to: { kind: "champions", key: champion.id },
          thing: championTile(state, champion),
        }))}
      />
      <GiftRows
        t={t}
        state={state}
        title={t("foePowers")}
        kind="powers"
        gifts={pickedFrom(state, "powers", powers)}
      />

      {card && (
        <Tiles
          state={state}
          title={t("encounter_boss")}
          tiles={[
            { key: card.id, to: { kind: "cards", key: card.id }, thing: cardTile(state, card) },
          ]}
        />
      )}
      {encounters.length > 0 && (
        <section class="numbers-group">
          <h3>{t("encounters")}</h3>
          <div class="numbers-card foe-list">
            {encounters.map(({ type, foes }) => (
              <div key={type}>
                <h4>{kindText(t, state, "encounter", type)}</h4>
                {foes.map((same) => (
                  <Foe key={same[0].id} t={t} state={state} same={same} />
                ))}
              </div>
            ))}
          </div>
        </section>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  AdventurePage.displayName = "AdventurePage";
}

function factsOf({ t, adventure }: AdventurePageProps): Stat[] {
  const { stars, champions } = adventure;
  return [
    { id: "stars", name: t("difficulty"), value: stars === null ? t("unknown") : starsOf(stars) },
    { id: "champions", name: t("limit"), value: t(champions.length > 0 ? "some" : "everyone") },
  ];
}

/** "20", or "20 – 35" when it goes by the difficulty */
function rangeOf(numbers: (number | null)[]) {
  const known = numbers.filter((one) => one !== null);
  const [least, most] = [Math.min(...known), Math.max(...known)];
  if (known.length === 0) {
    return "";
  }
  return least === most ? String(least) : `${least} – ${most}`;
}

/** Foe's props */
interface FoeProps {
  t: Translate;
  state: CardsState;
  /** the same foe for each difficulty */
  same: Encounter[];
}

/** a foe with its health, its mana and its powers */
function Foe({ t, state, same }: FoeProps) {
  const [{ name, card: key }] = same;
  const card = thingOf(state, "cards", key);
  const battles = same.flatMap((one) => one.battles);
  const health = rangeOf(battles.map((battle) => battle.health));
  const mana = rangeOf(battles.map((battle) => battle.mana));
  const source = pictureOf(state.version, card?.picture ?? null, 80);
  const isRound = card && hasRoundPicture(card);

  return (
    <div class="foe">
      <span class={isRound ? "foe__picture is-round" : "foe__picture"}>
        {source && <img src={source} alt="" loading="lazy" decoding="async" />}
      </span>
      <div>
        <b lang={langOf(state, name)}>
          {card ? (
            <PageLink state={state} to={{ kind: "cards", key: card.id }}>
              {name}
            </PageLink>
          ) : (
            name
          )}
        </b>
        {health && <span class="num">{`${t("health")} ${health}`}</span>}
        {mana && mana !== "0" && <span class="num">{`${t("mana")} ${mana}`}</span>}
        <Gifts
          state={state}
          given={{ powers: [...new Set(battles.flatMap(({ powers }) => powers))], items: [] }}
        />
      </div>
    </div>
  );
}

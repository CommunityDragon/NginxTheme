// A champion: its stats and its ability with one, two or three stars, or four where something takes it there, what
// unlocks it, how likely the shop has it, and its traits.
import { Fragment, type FunctionComponent } from "preact";
import { t as siteText } from "../../../api";
import { AllNumbers } from "../../../components/AllNumbers";
import { InnerLink } from "../../../components/InnerLink";
import { StatGrid } from "../../../components/StatGrid";
import type { Translate } from "../../../lib/dict";
import { hasModels, modelPageUrl } from "../../../lib/models-url";
import { hasSoundLists, soundListUrl } from "../../../lib/sounds-url";
import { teamKey, teamUrl } from "../../../lib/tft-team";
import { statsOf } from "../state/amounts";
import { type Champion, numbersOf } from "../state/files";
import { mostStars, withFourStars } from "../state/fourth-star";
import { pictureOf, priceOfChampion } from "../state/lists";
import type { SetState } from "../state/tftset";
import { FourthStar } from "./FourthStar";
import { PageHeader } from "./PageHeader";
import { PageLink } from "./PageLink";
import { SetText } from "./SetText";
import { ShopChance } from "./ShopChance";
import { StarSwitch } from "./StarSwitch";
import { Cards } from "./TraitsOverview";
import { UnlockCard } from "./UnlockCard";

/** ChampionPage's props */
export interface ChampionPageProps {
  t: Translate;
  state: SetState;
  champion: Champion;
}

/** the stars stay from one champion to the next */
export const ChampionPage: FunctionComponent<ChampionPageProps> = ({ t, state, champion }) => {
  const most = mostStars(champion);
  const stars = Math.min(state.stars.value, most);
  const { ability, stats } = withFourStars(champion, stars);
  const traits = champion.traits.flatMap((key) => state.byKey.traits.value.get(key) ?? []);

  return (
    <>
      <PageHeader t={t} state={state} subtitle={<Who t={t} state={state} champion={champion} />}>
        <InnerLink class="chip" {...state.linkBeside(champion.key)}>
          {t("sideBySide")}
        </InnerLink>
        {/* the planner has today's champions */}
        {!state.isOld && (
          <a class="chip" href={teamUrl(state.version, [teamKey(champion.id, state.set.value)])}>
            {t("planner")}
          </a>
        )}
        {hasModels(state.version) && (
          <a class="chip" href={modelPageUrl(state.version, champion.key)}>
            {siteText("details.model")}
          </a>
        )}
        {hasSoundLists(state.version) && (
          <a class="chip" href={soundListUrl(state.version, champion.key)}>
            {t("sounds")}
          </a>
        )}
      </PageHeader>
      <div class="numbers-cards">
        <section class="numbers-card">
          <StarSwitch t={t} state={state} most={most} />
          <StatGrid stats={statsOf(stats, stars, t)} />
          <FourthStar t={t} state={state} champions={[champion]} />
        </section>
        <section class="numbers-card">
          <div class="ability-card__header">
            {ability.icon && (
              <img src={pictureOf(state.version, ability.icon)} alt="" width={44} height={44} />
            )}
            <h3 lang={state.textLang}>{ability.name}</h3>
          </div>
          <SetText t={t} state={state} markup={ability.markup} stars={stars} most={most} />
          <div class="ability-card__more">
            <AllNumbers title={t("allNumbers")} numbers={numbersOf(ability)} />
          </div>
        </section>
        {champion.unlock && <UnlockCard t={t} state={state} unlock={champion.unlock} />}
        <ShopChance t={t} state={state} champion={champion} />
      </div>
      <Cards state={state} title={t("traits")} traits={traits} />
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionPage.displayName = "ChampionPage";
}

/** what it costs, and its traits as links */
function Who({ t, state, champion }: ChampionPageProps) {
  return (
    <>
      {t("gold", { n: priceOfChampion(champion) })}
      {champion.traits.map((key) => (
        <Fragment key={key}>
          <span class="between"> · </span>
          <PageLink state={state} to={{ kind: "traits", key }} lang={state.textLang}>
            {state.byKey.traits.value.get(key)?.name}
          </PageLink>
        </Fragment>
      ))}
    </>
  );
}

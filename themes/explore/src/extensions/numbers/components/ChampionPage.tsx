// A champion: the level and items to work with, the stats these give, and each ability with what its
// numbers come to.
import type { FunctionComponent } from "preact";
import { championChangesUrl } from "../../../lib/changes-url";
import type { Translate } from "../../../lib/dict";
import { nameList } from "../../../lib/name-list";
import { championSkinsUrl, hasSkins } from "../../../lib/skins";
import { soundsUrl } from "../../../lib/sounds-url";
import { wordFor } from "../../../lib/words";
import { isCopy } from "../state/address";
import { type Champion, fileOfPage, inMode, textLang } from "../state/files";
import type { NumbersState } from "../state/numbers";
import { useAbilityInAddress } from "../state/scrolling";
import { statsOf } from "../state/stats";
import type { Setup } from "../state/wearer";
import { AbilityCard } from "./AbilityCard";
import { BesideLink } from "./BesideLink";
import { BuildBar } from "./BuildBar";
import { HistoryPage } from "./HistoryPage";
import { ItemPicker } from "./ItemPicker";
import { Notice } from "./Notice";
import { PageHeader } from "./PageHeader";
import { PageTabs } from "./PageTabs";
import { Profile } from "./Profile";
import { StatsCard } from "./StatsCard";
import { WornItems } from "./WornItems";

/** ChampionPage's props */
export interface ChampionPageProps {
  t: Translate;
  state: NumbersState;
}

/** the build stays from one champion to the next */
export const ChampionPage: FunctionComponent<ChampionPageProps> = ({ t, state }) => {
  const champion = state.champion.value;
  const status = state.status.value;
  const { page } = state.picks.value;
  if (page === "" && (status === "none" || status === "failed")) {
    return <Notice t={t} state={state} />;
  }

  return (
    <>
      <PageHeader t={t} state={state} subtitle={champion && <Who t={t} champion={champion} />}>
        <Links t={t} state={state} />
      </PageHeader>
      <PageTabs t={t} state={state} />
      <div key={page} class="view-page">
        {page === "history" ? (
          <HistoryPage t={t} state={state} />
        ) : (
          <NumbersPage t={t} state={state} />
        )}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  ChampionPage.displayName = "ChampionPage";
}

/** what the champion does at the picked level with the picked items */
function NumbersPage({ t, state }: ChampionPageProps) {
  const champion = state.champion.value;
  return (
    <>
      <BuildBar t={t} state={state} />
      {champion ? (
        <Worked t={t} state={state} champion={champion} />
      ) : (
        <Notice t={t} state={state} />
      )}
      <ItemPicker t={t} state={state} />
    </>
  );
}

type OfChampion = ChampionPageProps & { champion: Champion };

function Who({ t, champion }: Omit<OfChampion, "state">) {
  const { positions = [], attackType } = champion;
  const roles = nameList(champion.roles.map((role) => wordFor(t, "role", role)));
  const lanes = nameList(positions.map(({ position }) => wordFor(t, "lane", position)));
  return (
    <>
      <span lang={textLang}>{champion.title}</span>
      {roles && <span class="numbers-roles">{roles}</span>}
      {lanes && <span class="numbers-roles is-extra">{lanes}</span>}
      {attackType && <span class="numbers-roles is-extra">{wordFor(t, "attack", attackType)}</span>}
    </>
  );
}

/** the other pages about the champion, and the file all of this is from: there before the champion
 *  is, so that nothing below them moves */
function Links({ t, state }: ChampionPageProps) {
  const { key: alias, page } = state.picks.value;
  return (
    <>
      {!isCopy(alias) && <BesideLink t={t} state={state} />}
      <a class="chip" href={`/${state.patch}/game/data/characters/${alias}/?view=model`}>
        {t("in3d")}
      </a>
      {hasSkins(state.patch) && !isCopy(alias) && (
        <a class="chip" href={championSkinsUrl(state.patch, alias)}>
          {t("skins")}
        </a>
      )}
      <a class="chip" href={soundsUrl(state.patch, alias)}>
        {t("voice")}
      </a>
      <a class="chip" href={championChangesUrl(alias)}>
        {t("changes")}
      </a>
      <a class="chip" href={fileOfPage(state.patch, "champions", alias, page)} title={t("file")}>
        JSON
      </a>
    </>
  );
}

/** everything that goes by the build */
function Worked({ t, state, champion }: OfChampion) {
  const mode = state.mode.value;
  const build = state.build.value;
  const worn = state.worn.value.map((item) => inMode(item, mode));
  const stats = statsOf(champion, build, worn);
  useAbilityInAddress();
  const setup: Setup = { level: build.level, stats, worn, given: state.given.value };
  return (
    <>
      <StatsCard t={t} state={state} stats={stats} resource={champion.resource} />
      <div class="numbers-cards">
        {champion.abilities.map((ability) => (
          <AbilityCard key={ability.spell} t={t} state={state} ability={ability} setup={setup} />
        ))}
      </div>
      <WornItems t={t} state={state} setup={setup} />
      <Profile t={t} champion={champion} />
    </>
  );
}

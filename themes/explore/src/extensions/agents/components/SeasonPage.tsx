// An act: when it was, its battle pass, events and weekly missions, and the borders of its rank. A season itself has its acts.
import type { FunctionComponent } from "preact";
import { TileShelf } from "../../../components/TileShelf";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import { daysText } from "../state/dates";
import type { Listed, RankBorder, Season } from "../state/files";
import { weeksOf } from "../state/missions";
import { eventsIn, isNow, isPlanned, isPlayed, passesOf } from "../state/seasons";
import { LinkRows } from "./LinkRows";
import { PageHeader } from "./PageHeader";
import { layoutOf } from "./things";
import { WeekCards } from "./WeekCards";

/** SeasonPage's props */
export interface SeasonPageProps {
  t: Translate;
  state: AgentsState;
  season: Season;
}

/** what is planned has nothing but its dates yet */
export const SeasonPage: FunctionComponent<SeasonPageProps> = ({ t, state, season }) => {
  const { passes, events, seasons } = state.lists;
  const borders = season.ranked?.borders ?? [];
  const acts = isPlayed(season) ? [] : seasons.value.filter((act) => isPartOf(act, season));

  return (
    <>
      <PageHeader t={t} state={state}>
        {daysText(season)}
        {isNow(season) && ` · ${t("now")}`}
      </PageHeader>
      {isPlanned(season) && <p class="about-text season-planned">{t("planned")}</p>}
      <LinkRows
        state={state}
        rows={acts.map((act) => ({
          listed: { kind: "seasons", thing: act },
          about: daysText(act),
        }))}
      />
      <TileShelf
        state={state}
        title={t("pass_battlepass")}
        things={passesOf(passes.value, "seasons", season.id).map(
          (thing): Listed => ({ kind: "passes", thing }),
        )}
        layout={layoutOf(state, "passes")}
      />
      <TileShelf
        state={state}
        title={t("events")}
        things={eventsIn(season, events.value).map((thing): Listed => ({ kind: "events", thing }))}
        layout={layoutOf(state, "events")}
      />
      {isPlayed(season) && (
        <WeekCards
          t={t}
          state={state}
          title={t("missions")}
          weeks={weeksOf(state.missions.value?.missions ?? [], season)}
        />
      )}
      {isPlayed(season) && <Borders t={t} state={state} borders={borders} />}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SeasonPage.displayName = "SeasonPage";
}

/** a season has its acts, and the one for a whole year those of both of its seasons */
const isPartOf = (act: Season, season: Season) =>
  isPlayed(act) && act.start >= season.start && act.end <= season.end;

/** Borders' props */
interface BordersProps extends Omit<SeasonPageProps, "season"> {
  borders: RankBorder[];
}

/** the badge of the act rank grows with the wins; the first one is what everybody starts with */
function Borders({ t, state, borders }: BordersProps) {
  const won = borders.filter(({ wins }) => wins > 0);
  return won.length > 0 ? (
    <section class="numbers-group">
      <h3>{t("rankBorders")}</h3>
      <ol class="rank-borders">
        {won.map(({ level, wins, picture }) => (
          <li key={level}>
            {state.hasPictures && (
              <span class="rank-borders__picture">
                {picture && (
                  <img src={pictureOf(state.version, picture, 320)} alt="" loading="lazy" />
                )}
              </span>
            )}
            {t("wins", { n: wins })}
          </li>
        ))}
      </ol>
    </section>
  ) : null;
}

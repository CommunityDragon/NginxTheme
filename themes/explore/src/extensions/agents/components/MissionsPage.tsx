// The missions of every week of today's act (?show=missions): this week's first, then the next ones.
import type { FunctionComponent } from "preact";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import { langOf } from "../state/library";
import { lastActWith, type Week, weeksAround, weeksOf } from "../state/missions";
import { WeekCards } from "./WeekCards";

/** MissionsPage's props */
export interface MissionsPageProps {
  t: Translate;
  state: AgentsState;
}

/** the headings stand before the file is there */
export const MissionsPage: FunctionComponent<MissionsPageProps> = ({ t, state }) => {
  const missions = state.missions.value?.missions ?? [];
  const act = lastActWith(missions, state.lists.seasons.value);
  const isWaiting = state.status.value !== "done";
  const { current, next, earlier } = weeksAround(act ? weeksOf(missions, act) : []);
  const part = (id: string, weeks: Week[], title = t(id)) => (
    <WeekCards key={id} t={t} state={state} title={title} weeks={weeks} />
  );

  return (
    <>
      <p class="about-text group-about">{t("missionsAbout")}</p>
      {isWaiting ? (
        <WeekCards t={t} state={state} title={t("thisWeek")} />
      ) : (
        <>
          {part("thisWeek", current)}
          {part("nextWeeks", next)}
          {part("earlierWeeks", earlier, current.length > 0 ? undefined : act?.name)}
          {act && (
            <PageLink
              state={state}
              to={{ kind: "seasons", key: act.id }}
              class="btn"
              lang={langOf(state, act.name)}
            >
              {act.name}
            </PageLink>
          )}
        </>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  MissionsPage.displayName = "MissionsPage";
}

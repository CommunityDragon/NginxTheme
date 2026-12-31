// Weeks beside each other, each with its missions: what to do, how often, and the experience for one of them.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import { daysText } from "../state/dates";
import { langOf } from "../state/library";
import type { Mission, Week } from "../state/missions";
import { isNow } from "../state/seasons";
import { FactRows } from "./FactRows";

/** WeekCards' props */
export interface WeekCardsProps {
  t: Translate;
  state: AgentsState;
  title: string;
  /** until they are there, one stands blank */
  weeks?: Week[];
}

/** nothing without weeks */
export const WeekCards: FunctionComponent<WeekCardsProps> = ({ t, state, title, weeks }) =>
  weeks?.length === 0 ? null : (
    <section class="numbers-group" aria-busy={!weeks}>
      <h3>{title}</h3>
      <div class="button-cards is-small">
        {weeks?.map((week) => <WeekCard key={week.start} t={t} state={state} week={week} />) ?? (
          <div class="numbers-card week-blank" />
        )}
      </div>
    </section>
  );

if (import.meta.env.MODE === "development") {
  WeekCards.displayName = "WeekCards";
}

function WeekCard({ t, state, week }: Omit<WeekCardsProps, "title" | "weeks"> & { week: Week }) {
  return (
    <section class={isNow(week) ? "numbers-card is-now" : "numbers-card"}>
      <header class="button-card__header">
        <h4>{daysText(week)}</h4>
        <span class="num">{experienceOf(week.missions, t)}</span>
      </header>
      <FactRows
        facts={week.missions.map(({ id, name, goals }) => ({
          id,
          name: name || id,
          lang: langOf(state, name),
          value: goals.map(({ amount }) => amount.toLocaleString(window.CD.lang)).join(" + "),
        }))}
      />
    </section>
  );
}

/** all missions of a week give the same */
const experienceOf = ([first]: Mission[], t: Translate) =>
  first?.xp ? t("xp", { n: first.xp.toLocaleString(window.CD.lang) }) : "";

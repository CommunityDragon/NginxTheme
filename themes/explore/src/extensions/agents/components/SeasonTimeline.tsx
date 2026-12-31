// All acts, year by year from the last one down to the closed beta: when each was, its battle pass and its
// events. Today's is marked. What is planned stands over it, in short.
import type { FunctionComponent } from "preact";
import { NoMatch } from "../../../components/NoMatch";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { pictureOf } from "../../../lib/version-pictures";
import type { AgentsState } from "../state/agents";
import { daysText } from "../state/dates";
import type { Season } from "../state/files";
import { langOf } from "../state/library";
import { eventsIn, isNow, passesOf, type Year, yearsOf } from "../state/seasons";
import { LinkRows } from "./LinkRows";
import { iconOf } from "./things";

/** SeasonTimeline's props */
export interface SeasonTimelineProps {
  t: Translate;
  state: AgentsState;
}

/** as much as a phone shows at first */
const BLANK_ACTS = ["a", "b", "c", "d", "e", "f"];

/** it has its shape before the files are there */
export const SeasonTimeline: FunctionComponent<SeasonTimelineProps> = ({ t, state }) => {
  if (!state.isListed.value) {
    return (
      <section class="numbers-group" aria-busy>
        <h3 class="num">{new Date().getUTCFullYear()}</h3>
        <ol class="timeline">
          {BLANK_ACTS.map((act) => (
            <li key={act} class="timeline__act" />
          ))}
        </ol>
      </section>
    );
  }

  const acts = state.found.value.flatMap(({ kind, thing }) => (kind === "seasons" ? [thing] : []));
  const years = yearsOf(acts);
  if (years.length === 0) {
    return (
      <NoMatch
        text={t("noMatch")}
        nearest={state.nearest.value}
        onNearest={state.type}
        clear={t("clear")}
        onClear={state.clearFilters}
      />
    );
  }
  // it is said once, where the first of them are
  const firstPlanned = years.find(({ planned }) => planned.length > 0);
  return (
    <>
      {years.map((year) => (
        <YearPart
          key={year.year}
          t={t}
          state={state}
          year={year}
          isPlanSaid={year === firstPlanned}
        />
      ))}
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SeasonTimeline.displayName = "SeasonTimeline";
}

/** YearPart's props */
interface YearPartProps extends SeasonTimelineProps {
  year: Year;
  isPlanSaid: boolean;
}

function YearPart({ t, state, year: { year, acts, planned }, isPlanSaid }: YearPartProps) {
  return (
    <section class="numbers-group">
      <h3 class="num">{year}</h3>
      {isPlanSaid && <p class="about-text season-planned">{t("planned")}</p>}
      <LinkRows
        state={state}
        rows={planned.map((act) => ({
          listed: { kind: "seasons", thing: act },
          about: daysText(act),
        }))}
      />
      {acts.length > 0 && (
        <ol class="timeline">
          {acts.map((act) => (
            <Act key={act.id} t={t} state={state} act={act} />
          ))}
        </ol>
      )}
    </section>
  );
}

function Act({ t, state, act }: SeasonTimelineProps & { act: Season }) {
  const isToday = isNow(act);
  const events = eventsIn(act, state.lists.events.value);
  return (
    <li class={isToday ? "timeline__act is-now" : "timeline__act"}>
      <PageLink state={state} to={{ kind: "seasons", key: act.id }} class="timeline__name">
        <b lang={langOf(state, act.name)}>{act.name}</b>
        {isToday && <span class="timeline__now">{t("now")}</span>}
        <span class="timeline__days">{daysText(act)}</span>
      </PageLink>
      <div class="timeline__links">
        {passesOf(state.lists.passes.value, "seasons", act.id).map((pass) => (
          <PageLink
            key={pass.id}
            state={state}
            to={{ kind: "passes", key: pass.id }}
            class="chip timeline__pass"
            title={pass.name}
          >
            <PassPicture state={state} listed={{ kind: "passes", thing: pass }} />
            {t("a_battlepass")}
          </PageLink>
        ))}
        {events.map(({ id, name }) => (
          <PageLink
            key={id}
            state={state}
            to={{ kind: "events", key: id }}
            class="chip"
            lang={langOf(state, name)}
          >
            <span class="timeline__event">{name || id}</span>
          </PageLink>
        ))}
      </div>
    </li>
  );
}

/** what stands for the pass in the lists too */
function PassPicture({
  state,
  listed,
}: {
  state: AgentsState;
  listed: Parameters<typeof iconOf>[1];
}) {
  const source = pictureOf(state.version, iconOf(state, listed).path, 80);
  return state.hasPictures && source ? <img src={source} alt="" loading="lazy" /> : null;
}

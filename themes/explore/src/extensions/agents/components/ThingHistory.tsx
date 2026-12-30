// What every version changed of an agent or a weapon, the newest first. Only the newest version's files know it.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { NEWEST } from "../../../lib/match-numbers";
import type { AgentsState } from "../state/agents";
import { abilityGroups, weaponRows } from "../state/change-rows";
import type { ChangedIn, ThingHistory as History, Moment } from "../state/number-files";
import { patchLabel } from "../state/patches";
import { ChangeGroups } from "./ChangeGroups";
import { InNewest } from "./InNewest";

/** ThingHistory's props */
export interface ThingHistoryProps {
  t: Translate;
  state: AgentsState;
}

/** so many show at once: what came last is what people come for */
const SHOWN = 5;

/** nothing while the server has no history of it */
export const ThingHistory: FunctionComponent<ThingHistoryProps> = ({ t, state }) => {
  const file = state.history.value;
  const isNewest = state.version === NEWEST;
  if (isNewest && (!file || file.status.value === "none")) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        <PageLink state={state} to={{ kind: "patches", key: "" }} class="shelf-link">
          {t("history")}
          <Icon name="right" class="sm" />
        </PageLink>
      </h3>
      {isNewest ? <Moments key={state.picks.value.key} t={t} state={state} /> : <InNewest t={t} />}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  ThingHistory.displayName = "ThingHistory";
}

function Moments({ t, state }: ThingHistoryProps) {
  const [isAll, setAll] = useState(false);
  const file = state.history.value;
  const history = file?.content.value;
  if (!history) {
    return (
      <div class="numbers-card moments-notice" role="status">
        {file?.status.value === "failed" && (
          <>
            <p class="about-text">{t("failed")}</p>
            <button type="button" class="btn" onClick={state.wantMatchFiles}>
              {t("again")}
            </button>
          </>
        )}
      </div>
    );
  }

  const { versions } = history;
  // a button for one more would take as much room as that one
  const isShort = versions.length <= SHOWN + 1;
  return (
    <>
      <ol class="numbers-card moments">
        {versions.slice(0, isAll || isShort ? undefined : SHOWN).map((moment) => (
          <li key={moment.version}>
            <PatchName
              t={t}
              state={state}
              moment={moment}
              hasPage={moment.version !== history.first}
            />
            <MomentChanges t={t} state={state} moment={moment} history={history} />
          </li>
        ))}
      </ol>
      {!isAll && !isShort && (
        <button type="button" class="btn moments-more" onClick={() => setAll(true)}>
          {t("showAll", { n: versions.length })}
        </button>
      )}
    </>
  );
}

/** PatchName's props */
interface PatchNameProps extends ThingHistoryProps {
  moment: ChangedIn;
  /** the oldest one has nothing before it, and so no page with its changes */
  hasPage: boolean;
}

/** the version, or the two between which it was: nobody could read those in the middle */
function PatchName({ t, state, moment, hasPage }: PatchNameProps) {
  const { version, between } = moment;
  const label = patchLabel(version);
  return (
    <div class="moment-patch">
      <h4 class="num">
        {hasPage ? (
          <PageLink state={state} to={{ kind: "patches", key: version }} class="owner-link">
            {label}
          </PageLink>
        ) : (
          label
        )}
      </h4>
      {between && <small>{betweenText(t, between)}</small>}
    </div>
  );
}

export const betweenText = (t: Translate, [from, to]: [string, string]) =>
  t("between", { from: patchLabel(from), to: patchLabel(to) });

/** MomentChanges' props */
interface MomentChangesProps extends ThingHistoryProps {
  moment: Moment;
  history: History;
}

/** the first one of all says whether the game began with it, as far as anybody knows */
function MomentChanges({ t, state, moment, history }: MomentChangesProps) {
  const { changes, version, data } = moment;
  if (changes.length === 0) {
    const came = version === history.first ? "oldest" : "newInGame";
    return <p class="about-text">{t(data === null ? "gone" : came)}</p>;
  }

  const isAgent = state.picks.value.kind === "agents";
  return (
    <ChangeGroups
      t={t}
      state={state}
      groups={isAgent ? abilityGroups(t, changes) : [{ id: "", rows: weaponRows(t, changes) }]}
    />
  );
}

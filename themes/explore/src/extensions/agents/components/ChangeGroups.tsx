// What a version changed of one thing: a row for each number with what it was and what it is, under the abilities
// or modes that they are about, and a sign where that is better or worse for the player.
import type { FunctionComponent } from "preact";
import { BeforeAfter } from "../../../components/BeforeAfter";
import type { Translate } from "../../../lib/dict";
import type { AgentsState } from "../state/agents";
import type { ChangeGroup, ChangeRow } from "../state/change-rows";
import { langOf } from "../state/library";
import type { Worth } from "../state/worth";

/** ChangeGroups' props */
export interface ChangeGroupsProps {
  t: Translate;
  state: AgentsState;
  groups: ChangeGroup[];
}

/** a group without a name has only its rows */
export const ChangeGroups: FunctionComponent<ChangeGroupsProps> = ({ t, state, groups }) => (
  <div class="change-groups">
    {groups.map(({ id, name, fate, rows }) => (
      <div key={id}>
        {name && (
          <h5>
            <span lang={langOf(state, name)}>{name}</span>
            {fate && <span class="fate-word">{t(fate)}</span>}
          </h5>
        )}
        {rows.length > 0 && (
          <dl>
            {rows.map((row) => (
              <Row key={row.id} t={t} row={row} />
            ))}
          </dl>
        )}
      </div>
    ))}
  </div>
);

if (import.meta.env.MODE === "development") {
  ChangeGroups.displayName = "ChangeGroups";
}

function Row({ t, row }: { t: Translate; row: ChangeRow }) {
  const { name, lang, about, from, to, worth } = row;
  return (
    <BeforeAfter
      label={
        <>
          <span lang={lang}>{name}</span>
          {about.map((one) => (
            <span key={one} class="change__basis">
              {one}
            </span>
          ))}
        </>
      }
      from={from}
      to={
        <>
          {to}
          {worth && <WorthSign t={t} worth={worth} />}
        </>
      }
      arrow={t("isNow")}
    />
  );
}

/** it points up for better and down for worse: the colour is not all that tells them apart */
export function WorthSign({ t, worth }: { t: Translate; worth: Worth }) {
  return (
    <svg class={`worth is-${worth}`} viewBox="0 0 12 12" role="img" aria-label={t(worth)}>
      <title>{t(worth)}</title>
      <path d={worth === "better" ? "M6 2l5 8H1z" : "M6 10l5-8H1z"} />
    </svg>
  );
}

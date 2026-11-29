// The mock's planner: the board, the team's count and traits on the left, the unit pool (filtered by
// cost) on the right. The team follows the hash, and a change to it is written back there.
import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { t } from "../../../../core/i18n";
import type { TD } from "../../../../workers/tftplan/protocol";
import { MAX, readTeam, teamTraits } from "../../state/team";
import { TeamBoard } from "../team-board";
import { TeamCount } from "../team-count";
import { TraitRow } from "../trait-row";
import { UnitTile } from "../unit-tile";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the set's units and traits */
  d: TD;
  /** the pool's cost filter (0: every cost) */
  cost: number;
  /** shows a short message (the board is full) */
  toast: (m: string) => void;
  /** the data's language (BCP 47) when it differs from the UI's (Dutch UI over English data) */
  lang?: string;
}

export const TeamPlan: FunctionComponent<Props> = ({ patch, d, cost, toast, lang }) => {
  const by = useMemo(() => new Map(d.u.map((u) => [u[0], u])), [d]);
  const [team, setTeam] = useState(() =>
    readTeam()
      .filter((k) => by.has(k))
      .slice(0, MAX),
  );
  useEffect(() => {
    const f = () =>
      setTeam(
        readTeam()
          .filter((k) => by.has(k))
          .slice(0, MAX),
      );
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, [by]);
  const save = (n: string[]) => {
    setTeam(n);
    history.replaceState(
      null,
      "",
      n.length ? `#team=${n.join(".")}` : location.pathname + location.search,
    );
  };
  const go = (k: string) => {
    if (team.includes(k)) save(team.filter((x) => x !== k));
    else if (team.length < MAX) save([...team, k]);
    else toast(t("tftplan.full"));
  };
  const traits = useMemo(() => teamTraits(team, by, d), [team, d]);

  const pool = cost ? d.u.filter((u) => u[2] === cost) : d.u;
  return (
    <div class="team-plan" lang={lang}>
      <div class="team-plan__side">
        <TeamBoard patch={patch} team={team} by={by} onToggle={go} />
        <TeamCount count={team.length} onClear={() => save([])} />
        {traits.length ? (
          traits.map((x) => <TraitRow patch={patch} trait={x} />)
        ) : (
          <p class="hint">{t("tftplan.hint")}</p>
        )}
      </div>
      <div class="team-plan__pool">
        {pool.map((u) => (
          <UnitTile patch={patch} unit={u} inTeam={team.includes(u[0])} onToggle={go} />
        ))}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") TeamPlan.displayName = "TeamPlan";

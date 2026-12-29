// The mock's planner: the board, the team's count and traits on the left, the unit pool (filtered
// by cost) on the right. The team follows the hash, and a change to it is written back there.
import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { t } from "../../../api";
import { TEAM_SIZE } from "../../../lib/tft-team";
import type { PlannerData } from "../../../workers/tftplan/protocol";
import { readTeam, teamTraits } from "../state/team";
import { TeamBoard } from "./TeamBoard";
import { TeamCode } from "./TeamCode";
import { TeamCount } from "./TeamCount";
import { TraitRow } from "./TraitRow";
import { UnitTile } from "./UnitTile";

/** TeamPlan's props */
export interface TeamPlanProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the set's units and traits */
  data: PlannerData;
  /** the pool's cost filter (0: every cost) */
  cost: number;
  /** shows a short message (the board is full) */
  toast: (message: string) => void;
  /** the data's language (BCP 47) when it differs from the UI's (Dutch UI over English data) */
  lang?: string;
}

/** the board, the team's count and traits, and the unit pool */
export const TeamPlan: FunctionComponent<TeamPlanProps> = ({ patch, data, cost, toast, lang }) => {
  const unitsByKey = useMemo(() => new Map(data.u.map((unit) => [unit[0], unit])), [data]);
  const [team, setTeam] = useState(() =>
    readTeam()
      .filter((key) => unitsByKey.has(key))
      .slice(0, TEAM_SIZE),
  );
  useEffect(() => {
    const onHashChange = () =>
      setTeam(
        readTeam()
          .filter((key) => unitsByKey.has(key))
          .slice(0, TEAM_SIZE),
      );
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, [unitsByKey]);
  const save = (newTeam: string[]) => {
    setTeam(newTeam);
    history.replaceState(
      null,
      "",
      newTeam.length ? `#team=${newTeam.join(".")}` : location.pathname + location.search,
    );
  };
  const toggleUnit = (key: string) => {
    if (team.includes(key)) {
      save(team.filter((member) => member !== key));
    } else if (team.length < TEAM_SIZE) {
      save([...team, key]);
    } else {
      toast(t("tftplan.full"));
    }
  };
  const traits = useMemo(() => teamTraits(team, unitsByKey, data), [team, data]);

  const pool = cost ? data.u.filter((unit) => unit[2] === cost) : data.u;
  return (
    <div class="team-plan" lang={lang}>
      <div class="team-plan__side">
        <TeamBoard patch={patch} team={team} unitsByKey={unitsByKey} onToggle={toggleUnit} />
        <TeamCount count={team.length} onClear={() => save([])} />
        {data.u.some((unit) => unit[5]) && (
          <TeamCode team={team} unitsByKey={unitsByKey} data={data} onTeam={save} toast={toast} />
        )}
        {traits.length ? (
          traits.map((trait) => <TraitRow patch={patch} trait={trait} />)
        ) : (
          <p class="hint">{t("tftplan.hint")}</p>
        )}
      </div>
      <div class="team-plan__pool">
        {pool.map((unit) => (
          <UnitTile
            patch={patch}
            unit={unit}
            inTeam={team.includes(unit[0])}
            onToggle={toggleUnit}
          />
        ))}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  TeamPlan.displayName = "TeamPlan";
}

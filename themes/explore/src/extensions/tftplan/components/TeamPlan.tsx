// The mock's planner: the board, the team's count and traits on the left, the unit pool (filtered
// by cost) on the right. The team follows the hash, and a change to it is written back there.

import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { t } from "../../../api";
import { pageAddress } from "../../../lib/page-address";
import { TEAM_SIZE, teamHash } from "../../../lib/tft-team";
import type { PlannerData } from "../../../workers/tftplan/protocol";
import { readTeam, type Team, teamTraits } from "../state/team";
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
  const [team, setTeam] = useState(() => readTeam(unitsByKey));
  useEffect(() => {
    const onMove = () => setTeam(readTeam(unitsByKey));
    addEventListener("popstate", onMove);
    return () => removeEventListener("popstate", onMove);
  }, [unitsByKey]);
  const save = (newTeam: Team) => {
    setTeam(newTeam);
    const { pathname, search } = pageAddress.now();
    pageAddress.write(
      newTeam.keys.length ? teamHash(newTeam.keys, newTeam.group) : pathname + search,
    );
  };
  const replaceWith = (keys: string[]) => save({ keys, group: "" });
  const toggleUnit = (key: string) => {
    if (team.keys.includes(key)) {
      save({ ...team, keys: team.keys.filter((member) => member !== key) });
    } else if (team.keys.length < TEAM_SIZE) {
      save({ ...team, keys: [...team.keys, key] });
    } else {
      toast(t("tftplan.full"));
    }
  };
  const traits = useMemo(() => teamTraits(team, unitsByKey, data), [team, data]);

  const pool = cost ? data.u.filter((unit) => unit[2] === cost) : data.u;
  return (
    <div class="team-plan" lang={lang}>
      <div class="team-plan__side">
        <TeamBoard patch={patch} team={team.keys} unitsByKey={unitsByKey} onToggle={toggleUnit} />
        <TeamCount count={team.keys.length} onClear={() => replaceWith([])} />
        {data.u.some((unit) => unit[5]) && (
          <TeamCode
            team={team.keys}
            unitsByKey={unitsByKey}
            data={data}
            onTeam={replaceWith}
            toast={toast}
          />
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
            inTeam={team.keys.includes(unit[0])}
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

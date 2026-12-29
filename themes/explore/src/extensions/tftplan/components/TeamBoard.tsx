// The board: TEAM_SIZE slots, the team's units in order and the rest empty.
import type { FunctionComponent } from "preact";
import { TEAM_SIZE } from "../../../lib/tft-team";
import type { Unit } from "../../../workers/tftplan/protocol";
import { UnitTile } from "./UnitTile";

/** TeamBoard's props */
export interface TeamBoardProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the team's unit keys, in order */
  team: string[];
  /** every unit by key */
  unitsByKey: Map<string, Unit>;
  /** takes a unit (by key) off the team */
  onToggle: (key: string) => void;
}

/** the board's TEAM_SIZE slots */
export const TeamBoard: FunctionComponent<TeamBoardProps> = ({
  patch,
  team,
  unitsByKey,
  onToggle,
}) => (
  <div class="team-board">
    {Array.from({ length: TEAM_SIZE }, (_, i) => {
      const unit = unitsByKey.get(team[i]);
      return unit ? (
        <UnitTile patch={patch} unit={unit} slot onToggle={onToggle} />
      ) : (
        <span class="team-board__empty-slot" />
      );
    })}
  </div>
);

if (import.meta.env.MODE === "development") {
  TeamBoard.displayName = "TeamBoard";
}

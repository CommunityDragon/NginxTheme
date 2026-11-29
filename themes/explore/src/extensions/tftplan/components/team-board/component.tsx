// The board: MAX slots, the team's units in order and the rest empty.
import type { FunctionComponent } from "preact";
import type { Unit } from "../../../../workers/tftplan/protocol";
import { MAX } from "../../state/team";
import { UnitTile } from "../unit-tile";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the team's unit keys, in order */
  team: string[];
  /** every unit by key */
  by: Map<string, Unit>;
  /** takes a unit (by key) off the team */
  onToggle: (key: string) => void;
}

export const TeamBoard: FunctionComponent<Props> = ({ patch, team, by, onToggle }) => (
  <div class="team-board">
    {Array.from({ length: MAX }, (_, i) => {
      const u = by.get(team[i]);
      return u ? (
        <UnitTile patch={patch} unit={u} slot onToggle={onToggle} />
      ) : (
        <span class="team-board__empty-slot" />
      );
    })}
  </div>
);

if (import.meta.env.MODE === "development") TeamBoard.displayName = "TeamBoard";

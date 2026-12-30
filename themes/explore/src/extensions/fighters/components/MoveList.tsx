// The moves of a fighter with what the game says about them, and the video where there is one.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { ownText, wordFor, wordIn } from "../../../lib/words";
import type { FightersState } from "../state/fighters";
import type { Fighter } from "../state/files";
import { hasUnknownButtons, moveGroups } from "../state/moves";
import { MoveCard } from "./MoveCard";

/** MoveList's props */
export interface MoveListProps {
  t: Translate;
  state: FightersState;
  fighter: Fighter;
}

/** under a heading for each kind of move */
export const MoveList: FunctionComponent<MoveListProps> = ({ t, state, fighter }) => (
  <section class="numbers-group">
    <h3>
      {t("moves")}
      <span class="num">{fighter.moves.length}</span>
    </h3>
    {hasUnknownButtons(fighter) && <p class="hint move-hint">{t("unknownButtons")}</p>}
    {moveGroups(fighter).map(({ id, moves }) => (
      <div key={id} class="move-group">
        <h4>{headingOf(t, state, id)}</h4>
        <div class="move-cards">
          {moves.map((move) => (
            <MoveCard key={move.id} t={t} state={state} fighter={fighter} move={move} />
          ))}
        </div>
      </div>
    ))}
  </section>
);

if (import.meta.env.MODE === "development") {
  MoveList.displayName = "MoveList";
}

/** a kind of move that is new has its own name */
const headingOf = (t: Translate, { words }: FightersState, id: string) =>
  ownText(t, id) ?? wordFor(t, "kind", id, wordIn(words.value, "kind", id)?.name);

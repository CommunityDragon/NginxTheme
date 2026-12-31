// The side column: the games to look in.
import type { FunctionComponent } from "preact";
import { gameChoices } from "../state/games";
import type { FindProps } from "./FindView";

/** as in the other views; on narrow pages the games are over the answer */
export const FindSide: FunctionComponent<FindProps> = ({ t, finder }) => (
  <>
    <div class="side-list__heading">{t("lookIn")}</div>
    {gameChoices(t("allGames")).map(({ id, name }) => (
      <button
        key={id}
        type="button"
        class={id === finder.game.value ? "side-list__item on" : "side-list__item"}
        aria-pressed={id === finder.game.value}
        onClick={() => finder.pickGame(id)}
      >
        <span class="side-list__text">{name}</span>
      </button>
    ))}
  </>
);

if (import.meta.env.MODE === "development") {
  FindSide.displayName = "FindSide";
}

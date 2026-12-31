// The field for words, the button for a picture, and the games to look in.
import type { FunctionComponent } from "preact";
import { FilterChips } from "../../../components/FilterChips";
import { Icon } from "../../../components/Icon";
import { gameChoices } from "../state/games";
import { ChoosePicture } from "./ChoosePicture";
import type { FindProps } from "./FindView";

/** typing searches after a short pause, Enter at once; on a wide page the games are in the side column */
export const FindBar: FunctionComponent<FindProps> = ({ t, finder }) => {
  const label = t("find", { example: t("example_1") });
  return (
    <>
      <form
        class="find-bar"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          finder.send();
        }}
      >
        <label class="filter lg find-bar__words">
          <Icon name="search" />
          <input
            type="search"
            enterkeyhint="search"
            autocomplete="off"
            autocapitalize="off"
            placeholder={label}
            aria-label={label}
            value={finder.typed.value}
            onInput={(e) => finder.type(e.currentTarget.value, e.isComposing)}
            onCompositionEnd={(e) => finder.type(e.currentTarget.value)}
          />
          <kbd>/</kbd>
        </label>
        <ChoosePicture class="btn find-bar__picture" label={t("choose")} onPicture={finder.give}>
          <Icon name="scan" />
          <span>{t("choose")}</span>
        </ChoosePicture>
      </form>
      <div class="find-games">
        <FilterChips
          chips={gameChoices(t("allGames"))}
          picked={finder.game.value}
          onPick={finder.pickGame}
        />
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  FindBar.displayName = "FindBar";
}

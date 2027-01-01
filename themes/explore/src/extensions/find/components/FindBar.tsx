// The games to look in, the field for words and the button for a picture.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";
import { KindBar } from "../../../components/KindBar";
import { gameChoices } from "../state/games";
import { ChoosePicture } from "./ChoosePicture";
import type { FindProps } from "./FindView";

/** typing searches after a short pause, Enter at once */
export const FindBar: FunctionComponent<FindProps> = ({ t, finder }) => {
  const label = t("find", { example: t("example_1") });
  return (
    <>
      <KindBar
        kinds={gameChoices(t("allGames")).map(({ id, name }) => ({ id, title: name }))}
        shown={finder.game.value}
        onShow={finder.pickGame}
      />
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
    </>
  );
};

if (import.meta.env.MODE === "development") {
  FindBar.displayName = "FindBar";
}

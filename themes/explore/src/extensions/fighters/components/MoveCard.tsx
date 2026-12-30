// A move: its name, its buttons, what it costs and what it does. Its video plays in the card.
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import { VideoScreen } from "../../../components/VideoScreen";
import type { Translate } from "../../../lib/dict";
import { partOf } from "../../../lib/list-address";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";
import type { FightersState } from "../state/fighters";
import type { Fighter, Move } from "../state/files";
import { langOf } from "../state/library";
import { Keys } from "./Keys";

/** MoveCard's props */
export interface MoveCardProps {
  t: Translate;
  state: FightersState;
  fighter: Fighter;
  move: Move;
}

/** a link to the move scrolls to it, and has its video ready */
export const MoveCard: FunctionComponent<MoveCardProps> = ({ t, state, fighter, move }) => {
  const { id, name, input, notation, notes, description, video } = move;
  const card = useRef<HTMLElement>(null);
  const part = partOf("move", id);
  const isOpen = state.part.value === part;
  useLayoutEffect(() => {
    if (isOpen) {
      card.current?.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, []);

  const { wide, large } = fighter.portraits;
  const label = t("play", { name });
  return (
    <article
      class={isOpen ? "numbers-card move-card is-open" : "numbers-card move-card"}
      ref={card}
    >
      <header>
        <h5 lang={langOf(state, name)}>{name}</h5>
        {input && <Keys t={t} input={input} notation={notation} />}
        {video && (
          <button
            type="button"
            class="move-card__play"
            aria-expanded={isOpen}
            aria-label={isOpen ? t("close") : label}
            title={isOpen ? t("close") : label}
            onClick={() => state.play(isOpen ? "" : part)}
          >
            <Icon name={isOpen ? "x" : "play"} class="sm" />
          </button>
        )}
      </header>
      {isOpen && video && (
        <VideoScreen
          source={fileUrl(state.version, video)}
          poster={pictureOf(state.version, wide ?? large, 512)}
          label={label}
          isPlaying={state.playing.value === part}
          onStart={() => state.play(part)}
          isLoop
        />
      )}
      {notes.length > 0 && <p class="move-card__notes">{notes.join(" · ")}</p>}
      {description && (
        <p class="about-text" lang={langOf(state, description)}>
          {description}
        </p>
      )}
    </article>
  );
};

if (import.meta.env.MODE === "development") {
  MoveCard.displayName = "MoveCard";
}

// A text of the game: its keywords and terms open their meaning, its cards lead to their pages.
import type { FunctionComponent } from "preact";
import { GameText, Words } from "../../../components/GameText";
import { PageLink } from "../../../components/PageLink";
import type { Translate } from "../../../lib/dict";
import { textOf } from "../../../lib/game-text";
import type { CardsState } from "../state/cards";
import type { Described } from "../state/files";
import { thingOf } from "../state/library";
import { langOf } from "../state/names";

/** CardText's props */
export interface CardTextProps {
  t: Translate;
  state: CardsState;
  text: Described;
}

/** the text as one block */
export const CardText: FunctionComponent<CardTextProps> = ({ t, state, text }) => (
  <GameText
    markup={text.markup}
    lang={langOf(state, text.description)}
    number={({ children }) => <b>{textOf(children)}</b>}
    words={(part) => (
      <Words text={part} onlyInGame={t("onlyInGame")}>
        {(plain) => plain}
      </Words>
    )}
    name={({ tag, of = "" }, inside) => {
      if (tag === "card") {
        return thingOf(state, "cards", of) ? (
          <PageLink state={state} to={{ kind: "cards", key: of }} class="card-link">
            {inside}
          </PageLink>
        ) : (
          inside
        );
      }
      const word = thingOf(state, "keywords", of);
      return word?.markup ? (
        <WordButton state={state} id={of}>
          {inside}
        </WordButton>
      ) : (
        <span class="is-name">{inside}</span>
      );
    }}
  />
);

if (import.meta.env.MODE === "development") {
  CardText.displayName = "CardText";
}

/** WordButton's props */
interface WordButtonProps {
  state: CardsState;
  /** of a keyword or a term */
  id: string;
  class?: string;
}

/** opens the meaning beside it */
export const WordButton: FunctionComponent<WordButtonProps> = (props) => {
  const { state, id, class: className = "word-button", children } = props;
  return (
    <button
      type="button"
      class={className}
      aria-haspopup="dialog"
      onClick={({ currentTarget }) => {
        state.asked.value = { id, button: currentTarget };
      }}
    >
      {children}
    </button>
  );
};

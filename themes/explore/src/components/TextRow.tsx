// A thing with a small picture and its text, to read without opening it: a relic, a power, an augment. Its
// styles are in styles/list-views.css.
import type { FunctionComponent } from "preact";

/** what a row shows */
export interface TextThing {
  name: string;
  /** of the name and of the text, when they are not in the page's language */
  lang?: string;
  textLang?: string;
  /** the small picture's address, none for what the game has no picture of */
  source?: string;
  /** classes of the picture: "is-round" for a circle */
  look?: string;
  /** beside the name: how rare it is */
  about?: string;
  text: string;
}

/** TextRow's props */
export interface TextRowProps {
  /** none while the list is on its way */
  thing?: TextThing;
}

/** as high as three lines of text under a name */
export const TEXT_ROW_HEIGHT = 96;
export const TEXT_ROW_WIDTH = 300;

/** inside a link with the class "text-row" */
export const TextRow: FunctionComponent<TextRowProps> = ({ thing }) => {
  if (!thing) {
    return <span class="text-row__icon" />;
  }
  const { name, lang, textLang, source, look, about, text } = thing;
  return (
    <>
      <span class={look ? `text-row__icon ${look}` : "text-row__icon"}>
        {source && <img src={source} alt="" loading="lazy" decoding="async" />}
      </span>
      <span class="text-row__text">
        <span class="text-row__name">
          <b lang={lang}>{name}</b>
          {about && <span>{about}</span>}
        </span>
        <span class="text-row__about" lang={textLang}>
          {text}
        </span>
      </span>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  TextRow.displayName = "TextRow";
}

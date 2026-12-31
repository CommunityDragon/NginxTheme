// The way from names to looks: the same words, searched in the pictures.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";
import { PaletteIcon } from "./PaletteIcon";

/** WordsLink's props */
export interface WordsLinkProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** a row after the results, once these are there */
export const WordsLink: FunctionComponent<WordsLinkProps> = ({ palette }) => {
  const isAnswered = palette.body === "list" || palette.body === "none";
  return isAnswered && palette.findWordsUrl ? (
    <a class="search-words-link" href={palette.findWordsUrl}>
      <PaletteIcon name="picture" />
      <span>{palette.tr("palette.findWords", { q: palette.query.trim() })}</span>
    </a>
  ) : null;
};

if (import.meta.env.MODE === "development") {
  WordsLink.displayName = "WordsLink";
}

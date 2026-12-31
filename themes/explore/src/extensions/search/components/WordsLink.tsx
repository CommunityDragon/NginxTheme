// The way from names to looks: the same words, searched in the pictures.
import type { FunctionComponent } from "preact";
import type { PaletteState } from "../state/use-palette";
import { PaletteIcon } from "./PaletteIcon";

/** WordsLink's props */
export interface WordsLinkProps {
  /** the palette's state and handlers (../../state/use-palette.ts) */
  palette: PaletteState;
}

/** a row after the results, or under the word that these are on their way */
export const WordsLink: FunctionComponent<WordsLinkProps> = ({ palette }) => {
  const hasBody = palette.body !== null && palette.body !== "error";
  return hasBody && palette.findWordsUrl ? (
    <a class="search-words-link" href={palette.findWordsUrl}>
      <PaletteIcon name="picture" />
      <span>{palette.tr("palette.findWords", { q: palette.query.trim() })}</span>
    </a>
  ) : null;
};

if (import.meta.env.MODE === "development") {
  WordsLink.displayName = "WordsLink";
}

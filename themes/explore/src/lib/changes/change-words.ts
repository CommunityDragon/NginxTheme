// The words that say what changed: "Cooldown", "by stage", "Ability power" of a stat. The page of what patches changed
// has them, and the page of every thing that a patch changed. They are apart from the texts of a view, so that a card's
// page needs only these, and only when there is something to say with them.
import { loadStrings, type Translate } from "../dict.ts";
import english from "./i18n/en.json";

let words: Promise<Translate> | undefined;

/** the words in the page's language; asked for once */
export function loadChangeWords() {
  words ??= loadStrings(
    english,
    import.meta.glob(["./i18n/*.json", "!./i18n/en.json"], { import: "default" }),
  );
  return words;
}

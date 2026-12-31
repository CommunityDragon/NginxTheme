// The pictures for some words.
import type { FunctionComponent } from "preact";
import type { FindProps } from "./FindView";
import { LookAlikes } from "./LookAlikes";

/** WordsPage's props */
export interface WordsPageProps extends FindProps {
  words: string;
}

/** only the pictures: words are never one certain file */
export const WordsPage: FunctionComponent<WordsPageProps> = ({ t, finder, words }) => (
  <LookAlikes t={t} finder={finder} title={t("forWords", { words })} />
);

if (import.meta.env.MODE === "development") {
  WordsPage.displayName = "WordsPage";
}

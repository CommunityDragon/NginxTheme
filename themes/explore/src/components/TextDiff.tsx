// A sentence with what is gone crossed out and what is new marked. Its styles are in
// styles/change-rows.css.
import type { FunctionComponent } from "preact";
import { wordDiff } from "../lib/word-diff";

/** TextDiff's props */
export interface TextDiffProps {
  from: string;
  to: string;
  lang?: string;
}

/** a number the game fills in: @TotalDamage@ */
const VARIABLE = /(@[^@\s]+@)/;

/** both sentences in one */
export const TextDiff: FunctionComponent<TextDiffProps> = ({ from, to, lang }) => (
  <p class="text-diff" lang={lang}>
    {wordDiff(from, to).map(({ kind, text }, index, all) => {
      const words = text.split(VARIABLE).map((part) =>
        VARIABLE.test(part) ? (
          <i key={part} class="change__variable">
            {part.slice(1, -1)}
          </i>
        ) : (
          part
        ),
      );
      const key = `${index}${kind}`;
      if (kind === "same") {
        return <span key={key}>{words}</span>;
      }
      if (kind === "old") {
        return <del key={key}>{words}</del>;
      }
      return (
        <ins key={key} class={all[index - 1]?.kind === "old" ? "is-instead" : undefined}>
          {words}
        </ins>
      );
    })}
  </p>
);

if (import.meta.env.MODE === "development") {
  TextDiff.displayName = "TextDiff";
}

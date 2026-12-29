// Every number the game has for something, by the names its files have for them.
import type { FunctionComponent } from "preact";

/** AllNumbers' props */
export interface AllNumbersProps {
  title: string;
  /** a name of the files, and what it is */
  numbers: [name: string, text: string][];
  lang?: string;
}

/** closed until it is wanted; nothing when there are none */
export const AllNumbers: FunctionComponent<AllNumbersProps> = ({ title, numbers, lang }) => {
  if (numbers.length === 0) {
    return null;
  }
  return (
    <details class="fold all-numbers">
      <summary>
        {title} <span class="num">{numbers.length}</span>
      </summary>
      <dl lang={lang}>
        {numbers.map(([name, text]) => (
          <div key={name}>
            <dt>{name}</dt>
            <dd class="num">{text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
};

if (import.meta.env.MODE === "development") {
  AllNumbers.displayName = "AllNumbers";
}

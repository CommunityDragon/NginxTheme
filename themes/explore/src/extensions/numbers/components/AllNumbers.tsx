// Every number and formula the game has for something, by the names its files have for them.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { type Numbers, textLang } from "../state/files";
import { written } from "../state/work-out";

/** AllNumbers' props */
export interface AllNumbersProps {
  t: Translate;
  thing: Numbers;
}

/** closed until it is wanted; nothing when there are none */
export const AllNumbers: FunctionComponent<AllNumbersProps> = ({ t, thing }) => {
  const formulas = Object.entries(thing.formulas ?? {}).map(([name, { text }]) => [name, text]);
  const values = Object.entries(thing.values ?? {}).map(([name, list]) => [
    name,
    list.map(written).join("/"),
  ]);
  const all = [...formulas, ...values];
  if (all.length === 0) {
    return null;
  }

  return (
    <details class="all-numbers">
      <summary>
        {t("allNumbers")} <span class="num">{all.length}</span>
      </summary>
      <dl lang={textLang}>
        {all.map(([name, text]) => (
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

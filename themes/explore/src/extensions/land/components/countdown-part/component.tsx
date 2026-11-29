// A countdown part, its unit small: 3<small>d</small>
import type { FunctionComponent } from "preact";
import { unit } from "../../state/format";

export interface Props {
  /** how many */
  value: number;
  /** of what: an Intl unit ("day", "hour") */
  unit: string;
  /** the page's language */
  lang: string;
}

export const CountdownPart: FunctionComponent<Props> = ({ value, unit: u, lang }) => (
  <>
    {unit(u, lang, "narrow")
      .formatToParts(value)
      .map((x, i) => (x.type === "unit" ? <small key={i}>{x.value}</small> : x.value))}
  </>
);

if (import.meta.env.MODE === "development") CountdownPart.displayName = "CountdownPart";

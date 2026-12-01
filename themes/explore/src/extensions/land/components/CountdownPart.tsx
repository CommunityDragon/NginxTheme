// A countdown part, its unit small: 3<small>d</small>
import type { FunctionComponent } from "preact";
import { unitFormat } from "../state/format";

/** CountdownPart's props */
export interface CountdownPartProps {
  /** how many */
  value: number;
  /** of what: an Intl unit ("day", "hour") */
  unit: string;
  /** the page's language */
  lang: string;
}

/** one part of a countdown: the number, its unit small */
export const CountdownPart: FunctionComponent<CountdownPartProps> = ({
  value,
  unit: unitName,
  lang,
}) => (
  <>
    {unitFormat(unitName, lang, { display: "narrow" })
      .formatToParts(value)
      .map((part, i) => (part.type === "unit" ? <small key={i}>{part.value}</small> : part.value))}
  </>
);

if (import.meta.env.MODE === "development") {
  CountdownPart.displayName = "CountdownPart";
}

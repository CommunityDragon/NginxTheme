// What a page of a champion, an item or a trait is about: the picture, the name, which opens the list of
// all, and what else there is.
import type { ComponentChildren, FunctionComponent } from "preact";
import { TitleSelect } from "./TitleSelect";

/** ThingHeader's props */
export interface ThingHeaderProps {
  /** none until it is known */
  icon?: string;
  /** a white sign, which needs something dark behind it on a light page too */
  isSign?: boolean;
  /** what the list is of, read out */
  label: string;
  name?: string;
  /** of the names, when they are not in the page's language */
  lang?: string;
  picked: string;
  rows: { key: string; name: string }[];
  onPick: (key: string) => void;
  /** a line under the name */
  subtitle?: ComponentChildren;
  /** links on the right */
  children?: ComponentChildren;
}

/** as high before the lists are there */
export const ThingHeader: FunctionComponent<ThingHeaderProps> = (props) => {
  const { icon, isSign, label, name, lang, picked, rows, onPick, subtitle, children } = props;
  return (
    <div class="view-header">
      <div class="view-header__portrait">
        {icon && <img src={icon} alt="" width={60} height={60} class={isSign ? "is-sign" : ""} />}
      </div>

      <div class="view-header__names">
        <TitleSelect label={label} title={name} lang={lang} picked={picked} onPick={onPick}>
          {rows.map((row) => (
            <option key={row.key} value={row.key}>
              {row.name}
            </option>
          ))}
        </TitleSelect>
        <p>{subtitle}</p>
      </div>
      {children && <div class="view-header__tools numbers-links">{children}</div>}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  ThingHeader.displayName = "ThingHeader";
}

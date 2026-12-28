// The page's title, which opens the browser's own list of patches or champions: on a phone there is no
// side column to pick from.
import type { FunctionComponent } from "preact";
import { Icon } from "../../../components/Icon";

/** TitleSelect's props */
export interface TitleSelectProps {
  /** what the list is of, read out */
  label: string;
  /** "" until it is known; the title is as high then */
  title: string;
  lang?: string;
  picked: string;
  options: { value: string; name: string }[];
  onPick: (value: string) => void;
}

/** the title with an arrow, and the list over both */
export const TitleSelect: FunctionComponent<TitleSelectProps> = (props) => {
  const { label, title, lang, picked, options, onPick } = props;
  return (
    <span class="changes-title" lang={lang}>
      <h2>{title}</h2>
      <Icon name="down" class="sm" />
      <select aria-label={label} value={picked} onChange={(e) => onPick(e.currentTarget.value)}>
        {options.map(({ value, name }) => (
          <option key={value} value={value}>
            {name}
          </option>
        ))}
      </select>
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  TitleSelect.displayName = "TitleSelect";
}

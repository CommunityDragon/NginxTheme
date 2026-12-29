// A view's title, which opens the browser's own list of everything it can show: on a phone there is no
// side column to pick from. Its styles are in styles/side-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";
import { Icon } from "./Icon";

/** TitleSelect's props */
export interface TitleSelectProps {
  /** what the list is of, read out */
  label: string;
  /** "" until it is known; the title is as high then */
  title?: string;
  lang?: string;
  picked: string;
  onPick: (value: string) => void;
  /** the list's options and groups */
  children: ComponentChildren;
}

/** the title with an arrow, and the list over both */
export const TitleSelect: FunctionComponent<TitleSelectProps> = (props) => {
  const { label, title, lang, picked, onPick, children } = props;
  return (
    <span class="title-select" lang={lang}>
      <h2>{title}</h2>
      <Icon name="down" class="sm" />
      <select aria-label={label} value={picked} onChange={(e) => onPick(e.currentTarget.value)}>
        {children}
      </select>
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  TitleSelect.displayName = "TitleSelect";
}

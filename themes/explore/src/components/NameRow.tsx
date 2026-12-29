// Things without a picture, such as the titles of players: rows with the name and a line under it. Its
// styles are in styles/list-views.css.
import type { ComponentChildren, FunctionComponent } from "preact";

/** NameRow's props */
export interface NameRowProps {
  /** none while the list is on its way */
  thing?: { name: string; lang?: string; about?: ComponentChildren };
}

export const NAME_ROW_HEIGHT = 66;
export const NAME_ROW_WIDTH = 165;

/** inside a link with the class "name-row" */
export const NameRow: FunctionComponent<NameRowProps> = ({ thing }) =>
  thing ? (
    <>
      <b lang={thing.lang}>{thing.name}</b>
      <span>{thing.about}</span>
    </>
  ) : null;

if (import.meta.env.MODE === "development") {
  NameRow.displayName = "NameRow";
}

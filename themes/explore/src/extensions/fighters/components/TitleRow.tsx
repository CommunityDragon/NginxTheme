// A title of a player, which has no picture: its name, and whose it is.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import type { FightersState } from "../state/fighters";
import type { Listed } from "../state/files";
import { tileOf } from "./things";

/** TitleRow's props */
export interface TitleRowProps {
  t: Translate;
  state: FightersState;
  /** none while the list is on its way */
  listed?: Listed;
  /** the fighter's name does not have to be on it */
  isOwnerKnown?: boolean;
}

export const TITLE_ROW_HEIGHT = 66;
export const TITLE_ROW_WIDTH = 165;

/** inside a link with the class "title-row" */
export const TitleRow: FunctionComponent<TitleRowProps> = ({ t, state, listed, isOwnerKnown }) => {
  if (!listed) {
    return null;
  }
  const { name, lang, about } = tileOf(t, state, listed, { isOwnerKnown });
  return (
    <>
      <b lang={lang}>{name}</b>
      <span>{about}</span>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  TitleRow.displayName = "TitleRow";
}

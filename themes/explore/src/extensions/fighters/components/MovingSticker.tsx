// A sticker that moves: the game has all its pictures on one sheet, four in each of four rows.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { pictureOf } from "../../../lib/version-pictures";
import type { Sticker } from "../state/files";

/** MovingSticker's props */
export interface MovingStickerProps {
  version: string;
  sticker: Sticker;
  /** the sheet's path */
  sheet: string;
}

/** the still stands there until the sheet is loaded, and for those who want less motion */
export const MovingSticker: FunctionComponent<MovingStickerProps> = (props) => {
  const { version, sticker, sheet } = props;
  const [isLoaded, setIsLoaded] = useState(false);
  return (
    <span class={isLoaded ? "sticker is-loaded" : "sticker"}>
      <img class="sticker__still" src={pictureOf(version, sticker.picture, 512)} alt="" />
      <img
        class="sticker__sheet"
        src={pictureOf(version, sheet, 1024)}
        alt=""
        onLoad={() => setIsLoaded(true)}
      />
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  MovingSticker.displayName = "MovingSticker";
}

// A picture of the interface in the middle of a box: in its own size when it is small, a little larger when it is tiny,
// and of a film strip only one picture. The box has its form from the start.
import type { ComponentChildren, FunctionComponent } from "preact";
import type { Picture } from "../state/files";
import { frameSize } from "../state/pictures";

/** GamePicture's props */
export interface GamePictureProps {
  picture: Picture;
  source: string;
  /** how wide the box is for its height */
  ratio: number;
  /** how many times its own size it may have */
  most: number;
  /** its points stay sharp when they are made larger */
  isSharp?: boolean;
  /** in place of the picture itself: a film */
  children?: ComponentChildren;
}

/** the share of the box that it fills at most, in percent */
const FILLED = 86;

/** in an element with the class "is-checked" */
export const GamePicture: FunctionComponent<GamePictureProps> = (props) => {
  const { picture, source, ratio, most, isSharp, children } = props;
  const { width, height, columns, rows } = frameSize(picture);
  const share = FILLED * Math.min(1, width / (height * ratio));
  return (
    <span
      class={isSharp ? "game-picture is-sharp" : "game-picture"}
      style={{ width: `min(${share}%, ${width * most}px)`, aspectRatio: `${width} / ${height}` }}
    >
      {children ?? (
        <img
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          style={{ width: `${columns * 100}%`, height: `${rows * 100}%` }}
        />
      )}
    </span>
  );
};

if (import.meta.env.MODE === "development") {
  GamePicture.displayName = "GamePicture";
}

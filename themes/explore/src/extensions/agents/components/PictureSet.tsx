// Several pictures of one thing beside each other, each in the form it has in the game: the three sizes of a
// player card, a map's loading screen and its minimap, a rank with its triangles.
import type { FunctionComponent } from "preact";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";

/** one of them */
export interface SetPicture {
  path: string | null;
  /** what it is called on the server: a size that is large enough for its place */
  side: 320 | 512 | 1024;
  /** its class, which has its form: "is-tall" */
  look: string;
}

/** PictureSet's props */
export interface PictureSetProps {
  version: string;
  /** the class of the whole */
  look: string;
  pictures: SetPicture[];
  /** what their links say */
  label: string;
}

/** those that the version does not have are left out */
export const PictureSet: FunctionComponent<PictureSetProps> = (props) => {
  const { version, look, pictures, label } = props;
  return (
    <div class={`picture-set ${look}`}>
      {pictures.map(
        ({ path, side, look: form }) =>
          path && (
            <a
              key={form}
              class={`picture-set__picture ${form}`}
              href={fileUrl(version, path)}
              title={label}
            >
              <img src={pictureOf(version, path, side)} alt="" />
            </a>
          ),
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PictureSet.displayName = "PictureSet";
}

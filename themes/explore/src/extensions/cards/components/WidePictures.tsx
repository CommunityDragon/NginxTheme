// More pictures of a guardian or a board, twice as wide as high: what it looks like in a match, and what is
// behind it. Each leads to its file.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";

/** WidePictures' props */
export interface WidePicturesProps {
  t: Translate;
  title: string;
  /** "lor/latest" */
  version: string;
  pictures: string[];
}

/** nothing when the version has none */
export const WidePictures: FunctionComponent<WidePicturesProps> = ({
  t,
  title,
  version,
  pictures,
}) => {
  if (pictures.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {title}
        {pictures.length > 1 && <span class="num">{pictures.length}</span>}
      </h3>
      <div class="wide-pictures">
        {pictures.map((path) => (
          <a
            key={path}
            class="art-page__picture"
            href={fileUrl(version, path)}
            title={t("fullPicture")}
          >
            <img src={pictureOf(version, path, 512)} alt="" loading="lazy" decoding="async" />
          </a>
        ))}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  WidePictures.displayName = "WidePictures";
}

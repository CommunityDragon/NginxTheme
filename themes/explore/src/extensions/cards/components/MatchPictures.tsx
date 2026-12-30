// What a guardian or a board looks like in a match: a few pictures beside each other, each with its file.
import type { FunctionComponent } from "preact";
import type { Translate } from "../../../lib/dict";
import { fileUrl, pictureOf } from "../../../lib/version-pictures";

/** MatchPictures' props */
export interface MatchPicturesProps {
  t: Translate;
  /** "lor/latest" */
  version: string;
  pictures: string[];
}

/** nothing when the version has none */
export const MatchPictures: FunctionComponent<MatchPicturesProps> = ({ t, version, pictures }) => {
  if (pictures.length === 0) {
    return null;
  }
  return (
    <section class="numbers-group">
      <h3>
        {t("inMatch")}
        <span class="num">{pictures.length}</span>
      </h3>
      <div class="match-pictures">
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
  MatchPictures.displayName = "MatchPictures";
}

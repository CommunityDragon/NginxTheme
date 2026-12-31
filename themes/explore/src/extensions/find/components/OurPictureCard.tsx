// A card about one of our pictures: large, with its name, its size and the ways to take it along.
import type { ComponentChildren, FunctionComponent } from "preact";
import { CopyButton } from "../../../components/CopyButton";
import type { Translate } from "../../../lib/dict";
import { splitPath } from "../../../lib/file-url";
import { breakAfter } from "../../../lib/markup";
import { gameName } from "../state/games";
import { fileOf, folderOf, nameOf, type Place, smallOf } from "../state/pictures";
import type { OurPicture } from "../state/service";

/** OurPictureCard's props */
export interface OurPictureCardProps {
  /** the extension's strings */
  t: Translate;
  picture: OurPicture & Partial<Place>;
  /** where the same picture is too, also in another size */
  others?: Place[];
  /** classes of the card */
  look?: string;
  /** over its name */
  label?: string;
  /** beside the other ways */
  children?: ComponentChildren;
}

/** it has its size from the start; the other places of the picture are folded */
export const OurPictureCard: FunctionComponent<OurPictureCardProps> = (props) => {
  const { t, picture, others = [], look = "", label, children } = props;
  const { width, height } = picture;
  const { folder, name } = splitPath(picture.path);
  return (
    <section class={`numbers-card find-card ${look}`}>
      <span class="find-card__picture is-checked is-whole">
        <img key={picture.path} src={smallOf(picture, 512)} alt="" decoding="async" />
      </span>
      <div class="find-card__text">
        {label && (
          <p class="find-card__label" role="status">
            {label}
          </p>
        )}
        <h3>{name}</h3>
        <p>
          {gameName(picture.game)}
          {width && height && <span class="num"> · {sizeOf({ width, height })}</span>}
        </p>
        <p class="find-card__folder">{breakAfter(folder, /\//g)}</p>
      </div>
      <div class="find-card__ways">
        <CopyButton text={new URL(fileOf(picture), location.href).href} label={t("copy")} />
        <a class="btn" href={fileOf(picture)}>
          {t("open")}
        </a>
        <a class="btn" href={folderOf(picture)}>
          {t("folder")}
        </a>
        {children}
      </div>
      {others.length > 0 && (
        <details class="find-card__same">
          <summary>{t("same", { n: others.length })}</summary>
          <ul>
            {others.map((place) => (
              <li key={nameOf(place)}>
                <a class="owner-link" href={folderOf(place)}>
                  {breakAfter(place.path, /\//g)}
                </a>
                <span class="num"> · {sizeOf(place)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
};

const sizeOf = ({ width, height }: Pick<Place, "width" | "height">) => `${width} × ${height}`;

if (import.meta.env.MODE === "development") {
  OurPictureCard.displayName = "OurPictureCard";
}

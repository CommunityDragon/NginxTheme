// A card about one of our pictures: large, with its name, its size and the ways to take it along.
import type { ComponentChildren, FunctionComponent } from "preact";
import { CopyButton } from "../../../components/CopyButton";
import type { Translate } from "../../../lib/dict";
import { splitPath } from "../../../lib/file-url";
import { breakAfter } from "../../../lib/markup";
import { gameName } from "../state/games";
import { fileOf, folderOf, smallOf } from "../state/pictures";
import type { FoundPicture, OurPicture } from "../state/service";

/** OurPictureCard's props */
export interface OurPictureCardProps {
  /** the extension's strings */
  t: Translate;
  picture: OurPicture & Partial<FoundPicture>;
  /** classes of the card */
  look?: string;
  /** over its name */
  label?: string;
  /** beside the other ways */
  children?: ComponentChildren;
}

/** it has its size from the start; the other places of the picture are folded */
export const OurPictureCard: FunctionComponent<OurPictureCardProps> = (props) => {
  const { t, picture, look = "", label, children } = props;
  const { width, height, same = [] } = picture;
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
          {width && height && <span class="num"> · {`${width} × ${height}`}</span>}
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
      {same.length > 0 && (
        <details class="find-card__same">
          <summary>{t("same", { n: same.length })}</summary>
          <ul>
            {same.map((path) => (
              <li key={path}>
                <a class="owner-link" href={folderOf({ ...picture, path })}>
                  {breakAfter(path, /\//g)}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  OurPictureCard.displayName = "OurPictureCard";
}

// A picture or another file to keep: it is drawn in its own form, and saved when it is pressed. Several of them lie
// in rows of the same height, in an element with the class "file-tiles". Its styles are in styles/list-views.css.
import type { FunctionComponent } from "preact";
import { Icon } from "./Icon";

/** FileTile's props */
export interface FileTileProps {
  /** the file, and what it is called when it is saved: "Star Guardian Ahri - Splash art.jpg" */
  href: string;
  fileName: string;
  title: string;
  /** how wide it is for its height */
  ratio: number;
  /** the small picture of it; a 3D model has a sign and its ending in its place */
  source?: string;
}

/** a link that saves the file */
export const FileTile: FunctionComponent<FileTileProps> = (props) => {
  const { href, fileName, title, ratio, source } = props;
  return (
    <a class="file-tile" style={{ "--ratio": ratio }} href={href} download={fileName}>
      {source ? (
        <img src={source} alt="" loading="lazy" />
      ) : (
        <span class="file-tile__sign">
          <Icon name="cube" />
          <small>{endingOf(fileName)}</small>
        </span>
      )}
      <span>{title}</span>
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  FileTile.displayName = "FileTile";
}

const endingOf = (path: string) => path.slice(path.lastIndexOf("."));

/** "Star Guardian Ahri - Splash art.jpg" */
export const fileNameOf = (name: string, title: string, path: string) =>
  `${name} - ${title}${endingOf(path)}`;

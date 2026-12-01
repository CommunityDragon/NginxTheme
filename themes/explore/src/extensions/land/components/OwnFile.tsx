// One of the visitor's own files: icon tile, name over its folder, and the patch it is in (the
// game's name too when it is not this page's game)
import type { FunctionComponent } from "preact";
import { iconOf } from "../../../lib/rows";
import { decode } from "../state/own-files";
import { openHref } from "../state/page";

/** OwnFile's props */
export interface OwnFileProps {
  /** its path from the root, a folder's with a trailing / */
  path: string;
  /** this page's game */
  game: string;
}

/** one of the visitor's own files: icon tile, name over its folder, and its patch */
export const OwnFile: FunctionComponent<OwnFileProps> = ({ path, game }) => {
  const isFolder = path.endsWith("/");
  const segments = decode(path)
    .replace(/^\/|\/$/g, "")
    .split("/");
  const [pathGame, channel] = segments;
  const fileName = segments.length > 1 ? segments[segments.length - 1] : segments[0] || "/";
  const folder = segments.slice(2, -1).join("/");
  const iconName = isFolder ? "folder" : iconOf(fileName);
  const mask = `var(--i-${iconName}) center/contain no-repeat`;
  const versionLabel =
    segments.length > 2 ? (pathGame === game ? channel : `${pathGame} ${channel}`) : "";
  return (
    <a class="own" href={openHref(path)} title={decode(path)}>
      <span class={isFolder ? "own__tile folder-icon" : "own__tile"} aria-hidden="true">
        <span class="mask-icon" style={`-webkit-mask:${mask};mask:${mask}`} />
      </span>
      <span class="own__text">
        <span class="own__name">{fileName}</span>
        <span class="own__path">{folder || (segments.length > 1 ? pathGame : "")}</span>
      </span>
      {versionLabel && (
        <span class={channel === "latest" ? "own__version own__version--latest" : "own__version"}>
          {versionLabel}
        </span>
      )}
    </a>
  );
};

if (import.meta.env.MODE === "development") OwnFile.displayName = "OwnFile";

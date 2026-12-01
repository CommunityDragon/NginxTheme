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
  const channel = segments[1];
  const fileName = fileNameOf(segments);
  const iconName = isFolder ? "folder" : iconOf(fileName);
  const mask = `var(--i-${iconName}) center/contain no-repeat`;
  const versionLabel = versionLabelOf(segments, game);

  return (
    <a class="own" href={openHref(path)} title={decode(path)}>
      <span class={isFolder ? "own__tile folder-icon" : "own__tile"} aria-hidden="true">
        <span class="mask-icon" style={`-webkit-mask:${mask};mask:${mask}`} />
      </span>
      <span class="own__text">
        <span class="own__name">{fileName}</span>
        <span class="own__path">{folderLine(segments)}</span>
      </span>
      {versionLabel && (
        <span class={channel === "latest" ? "own__version own__version--latest" : "own__version"}>
          {versionLabel}
        </span>
      )}
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  OwnFile.displayName = "OwnFile";
}

/** the path's last segment ("/" for the root) */
function fileNameOf(segments: string[]) {
  if (segments.length > 1) {
    return segments[segments.length - 1];
  }
  return segments[0] || "/";
}

/** the patch it is in, after its game's name when that is not this page's game ("" above a
 *  patch) */
function versionLabelOf(segments: string[], game: string) {
  const [pathGame, channel] = segments;
  if (segments.length <= 2) {
    return "";
  }
  return pathGame === game ? channel : `${pathGame} ${channel}`;
}

/** the line under the name: its folder inside the patch, else its game ("" for the root) */
function folderLine(segments: string[]) {
  const folder = segments.slice(2, -1).join("/");
  if (folder) {
    return folder;
  }
  return segments.length > 1 ? segments[0] : "";
}

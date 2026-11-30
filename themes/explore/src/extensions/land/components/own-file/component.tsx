// One of the visitor's own files: icon tile, name over its folder, and the patch it is in (the
// game's name too when it is not this page's game)
import type { FunctionComponent } from "preact";
import { iconOf } from "../../../../lib/rows";
import { decode } from "../../state/own-files";
import { open } from "../../state/util";

export interface Props {
  /** its path from the root, a folder's with a trailing / */
  path: string;
  /** this page's game */
  game: string;
}

export const OwnFile: FunctionComponent<Props> = ({ path: p, game: g }) => {
  const dir = p.endsWith("/");
  const seg = decode(p)
    .replace(/^\/|\/$/g, "")
    .split("/");
  const [gm, ch] = seg;
  const n = seg.length > 1 ? seg[seg.length - 1] : seg[0] || "/";
  const at = seg.slice(2, -1).join("/");
  const k = dir ? "folder" : iconOf(n);
  const m = `var(--i-${k}) center/contain no-repeat`;
  const v = seg.length > 2 ? (gm === g ? ch : `${gm} ${ch}`) : "";
  return (
    <a class="own" href={open(p)} title={decode(p)}>
      <span class={dir ? "own__tile fo" : "own__tile"} aria-hidden="true">
        <span class="mask-icon" style={`-webkit-mask:${m};mask:${m}`} />
      </span>
      <span class="own__text">
        <span class="own__name">{n}</span>
        <span class="own__path">{at || (seg.length > 1 ? gm : "")}</span>
      </span>
      {v && <span class={ch === "latest" ? "own__version lt" : "own__version"}>{v}</span>}
    </a>
  );
};

if (import.meta.env.MODE === "development") OwnFile.displayName = "OwnFile";

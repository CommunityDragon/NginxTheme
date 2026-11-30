// Where you are (the patch, the last few ancestor folders, then the folders inside this one) and
// the folders you opened recently (cd.recent, written by core)
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../../core/i18n";
import { readList } from "../../../../lib/lists";
import { childFolders } from "../../state/child-folders";
import { segment, twin } from "../../state/folder-names";
import { FolderIcon } from "../folder-icon";

const KIDS = 7;
const ANC = 4;

export interface Props {
  CD: CDGlobal;
}

export const SidePanel: FunctionComponent<Props> = ({ CD }) => {
  const here = location.pathname;
  let href = "/";
  const all = CD.segments.map((s) => {
    href += `${encodeURIComponent(s)}/`;
    return [s, href] as const;
  });
  // the patch, then at most ANC ancestors (the first one prefixed "…/" when some are hidden)
  // under a game root (/val/latest/) the game and its channel both stay
  const keep = CD.gameRoot ? 1 : 0;
  const cut = Math.max(keep, all.length - 1 - ANC);
  const path = all.filter((_, i) => i <= keep || i > cut);
  const sub = childFolders();
  const indent = (depth: number) => ({
    paddingLeft: `${10 + Math.min(depth, 6) * 12}px`,
  });
  const rec = readList("cd.recent")
    .filter((p) => p !== here)
    .slice(0, 6);
  return (
    <>
      {path.length > 0 && (
        <>
          <div class="sh">{t("side.location")}</div>
          {path.map(([s, u], i) => (
            <a
              class={`si${u === here ? " on cur" : ""}`}
              href={u}
              title={i ? decodeURIComponent(u) : undefined}
              style={indent(i)}
            >
              <FolderIcon />
              <span class="t">
                {i === keep + 1 && cut > keep && <span class="fa">…/</span>}
                {s}
              </span>
            </a>
          ))}
          {sub.slice(0, KIDS).map(([s, u]) => (
            <a class="si" href={u} title={s} style={indent(path.length)}>
              <FolderIcon />
              <span class="t">{s}</span>
            </a>
          ))}
          {sub.length > KIDS && (
            <button
              type="button"
              class="si more"
              style={{
                paddingLeft: `${10 + Math.min(path.length, 6) * 12 + 25}px`,
              }}
              onClick={() =>
                document.getElementById("list")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              {tn("side.more", sub.length - KIDS)}
            </button>
          )}
        </>
      )}
      {rec.length > 0 && (
        <>
          <div class="sh">{t("side.recent")}</div>
          {rec.map((p) => (
            <a class="si" href={p} title={p}>
              <FolderIcon />
              <span class="t">
                {twin(p, rec) && <span class="fa">{twin(p, rec)}</span>}
                {segment(p) || "/"}
              </span>
            </a>
          ))}
        </>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") SidePanel.displayName = "SidePanel";

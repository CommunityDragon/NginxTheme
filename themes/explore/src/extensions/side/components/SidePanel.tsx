// Where you are (the patch, the last few ancestor folders, then the folders inside this one) and
// the folders you opened recently (cd.recent, written by core).
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
import { readList } from "../../../lib/lists";
import { childFolders } from "../state/child-folders";
import { segment, twin } from "../state/folder-names";
import { FolderIcon } from "./FolderIcon";

/** subfolders listed before the "n more" button */
const MAX_SUBFOLDERS = 7;
/** ancestors listed between the patch and this folder */
const MAX_ANCESTORS = 4;

/** SidePanel's props */
export interface SidePanelProps {
  /** the page's window.CD */
  CD: CDGlobal;
}

/** the Location list (patch, ancestors, subfolders) and the Recent list */
export const SidePanel: FunctionComponent<SidePanelProps> = ({ CD }) => {
  const here = location.pathname;
  let href = "/";
  const crumbs = CD.segments.map((folderName) => {
    href += `${encodeURIComponent(folderName)}/`;
    return [folderName, href] as const;
  });
  // the patch, then at most MAX_ANCESTORS ancestors (the first one prefixed "…/" when some are
  // hidden)
  // under a game root (/val/latest/) the game and its channel both stay
  const lastKept = CD.gameRoot ? 1 : 0;
  const hiddenUpTo = Math.max(lastKept, crumbs.length - 1 - MAX_ANCESTORS);
  const path = crumbs.filter((_, i) => i <= lastKept || i > hiddenUpTo);
  const subfolders = childFolders();
  const indent = (depth: number) => ({
    paddingLeft: `${10 + Math.min(depth, 6) * 12}px`,
  });
  const recent = readList("cd.recent")
    .filter((recentPath) => recentPath !== here)
    .slice(0, 6);
  return (
    <>
      {path.length > 0 && (
        <>
          <div class="side-list__heading">{t("side.location")}</div>
          {path.map(([name, url], i) => (
            <a
              class={`side-list__item${url === here ? " on cur" : ""}`}
              href={url}
              title={i ? decodeURIComponent(url) : undefined}
              style={indent(i)}
            >
              <FolderIcon />
              <span class="side-list__text">
                {i === lastKept + 1 && hiddenUpTo > lastKept && (
                  <span class="side-list__hint">…/</span>
                )}
                {name}
              </span>
            </a>
          ))}
          {subfolders.slice(0, MAX_SUBFOLDERS).map(([name, url]) => (
            <a class="side-list__item" href={url} title={name} style={indent(path.length)}>
              <FolderIcon />
              <span class="side-list__text">{name}</span>
            </a>
          ))}
          {subfolders.length > MAX_SUBFOLDERS && (
            <button
              type="button"
              class="side-list__item more"
              style={{
                paddingLeft: `${10 + Math.min(path.length, 6) * 12 + 25}px`,
              }}
              onClick={() =>
                document.getElementById("list")?.scrollIntoView({ behavior: "smooth" })
              }
            >
              {tn("side.more", subfolders.length - MAX_SUBFOLDERS)}
            </button>
          )}
        </>
      )}
      {recent.length > 0 && (
        <>
          <div class="side-list__heading">{t("side.recent")}</div>
          {recent.map((folder) => (
            <a class="side-list__item" href={folder} title={folder}>
              <FolderIcon />
              <span class="side-list__text">
                {twin(folder, recent) && (
                  <span class="side-list__hint">{twin(folder, recent)}</span>
                )}
                {segment(folder) || "/"}
              </span>
            </a>
          ))}
        </>
      )}
    </>
  );
};

if (import.meta.env.MODE === "development") SidePanel.displayName = "SidePanel";
